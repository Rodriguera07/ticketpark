import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus } from "react-native";
import { NewReservationInput, Reservation } from "@/domain/entities/Reservation";
import { ListReservationsUseCase } from "@/domain/usecases/ListReservationsUseCase";
import { CreateReservationUseCase } from "@/domain/usecases/CreateReservationUseCase";
import { CancelReservationUseCase } from "@/domain/usecases/CancelReservationUseCase";
import { ReservationApiDataSource } from "@/data/datasources/ReservationApiDataSource";
import { ReservationRepositoryImpl } from "@/data/repositories/ReservationRepositoryImpl";
import { createPrintService, PrintResult } from "@/data/services/PrintService";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";

const printService = createPrintService();

// Reservas mudam com bem menos frequência que entradas/saídas — poll mais
// espaçado que o de TicketsContext (5s) é suficiente aqui.
const RESERVATIONS_POLL_INTERVAL_MS = 20000;

function buildUseCases(accountId: string) {
  const reservationRepository = new ReservationRepositoryImpl(new ReservationApiDataSource(accountId));
  return {
    listReservationsUseCase: new ListReservationsUseCase(reservationRepository),
    createReservationUseCase: new CreateReservationUseCase(reservationRepository),
    cancelReservationUseCase: new CancelReservationUseCase(reservationRepository),
  };
}

interface ReservationsContextValue {
  reservations: Reservation[];
  loading: boolean;
  creating: boolean;
  cancelingId: string | null;
  createReservation: (input: NewReservationInput) => Promise<Reservation>;
  cancelReservation: (id: string) => Promise<void>;
  printReservationReceipt: (reservation: Reservation) => Promise<PrintResult>;
  refresh: () => Promise<void>;
}

const ReservationsContext = createContext<ReservationsContextValue | undefined>(undefined);

export function ReservationsProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const { config } = useParkingConfig();
  const accountId = user?.id ?? null;
  // GET /api/reservations também promove reservas vencidas a tickets no
  // servidor — atualizar os tickets aqui garante que o Painel reflita isso
  // sem esperar o próximo refresh independente do TicketsContext. `tickets`
  // também alimenta a validação de placa duplicada em createReservation.
  const { tickets, refresh: refreshTickets } = useTickets();
  const appState = useRef(AppState.currentState);

  const [loading, setLoading] = useState(true);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [creating, setCreating] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);

  const useCases = useMemo(() => (accountId ? buildUseCases(accountId) : null), [accountId]);

  // Mesmo papel do `revision` em TicketsContext: descarta leituras iniciadas
  // antes de uma reserva ser criada/cancelada aqui.
  const revision = useRef(0);

  const loadReservations = useCallback(async () => {
    if (!useCases) return;
    const startedAt = revision.current;
    const list = await useCases.listReservationsUseCase.execute();
    if (startedAt !== revision.current) return;
    setReservations(list);
    setLoading(false);
  }, [useCases]);

  const refresh = useCallback(async () => {
    await loadReservations();
    await refreshTickets();
  }, [loadReservations, refreshTickets]);

  useEffect(() => {
    setLoading(true);
    // Se falhar, segue "carregando" até o poll conseguir, em vez de afirmar
    // que não há nenhuma reserva.
    loadReservations().catch(() => {});
  }, [loadReservations]);

  // Poll em segundo plano — pega reservas criadas/canceladas em outro
  // dispositivo sem precisar de F5. Só a lista de reservas, sem cascatear
  // pro refreshTickets a cada ciclo (TicketsContext já faz o próprio poll,
  // mais curto, de forma independente). Só busca com o app/aba em primeiro
  // plano — corta consumo de comandos no Redis em segundo plano (o listener
  // de AppState abaixo já reconsulta uma vez ao voltar pro primeiro plano).
  useEffect(() => {
    if (!useCases) return;
    const interval = setInterval(() => {
      if (appState.current !== "active") return;
      loadReservations().catch(() => {});
    }, RESERVATIONS_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [useCases, loadReservations]);

  // Reconsulta ao voltar pro primeiro plano — mesmo padrão de TicketsContext/
  // ParkingConfigContext/NotificationsContext, pra trazer reservas criadas/
  // canceladas em outro dispositivo enquanto este ficou em segundo plano.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const cameToForeground = appState.current.match(/inactive|background/) && nextState === "active";
      appState.current = nextState;
      if (cameToForeground) refresh().catch(() => {});
    });
    return () => subscription.remove();
  }, [refresh]);

  const createReservation = useCallback(
    async (input: NewReservationInput) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para criar a reserva.");
      }
      setCreating(true);
      try {
        const reservation = await useCases.createReservationUseCase.execute(input, reservations, tickets);
        // Já está salva no servidor: aparece na hora, e uma falha só na releitura
        // não pode virar "erro ao reservar" (o operador reservava de novo).
        revision.current += 1;
        setReservations((current) =>
          [...current.filter((item) => item.id !== reservation.id), reservation].sort((a, b) =>
            a.scheduledDate.localeCompare(b.scheduledDate)
          )
        );
        await refresh().catch(() => {});
        return reservation;
      } finally {
        setCreating(false);
      }
    },
    [useCases, refresh, reservations, tickets]
  );

  const cancelReservation = useCallback(
    async (id: string) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para cancelar a reserva.");
      }
      setCancelingId(id);
      try {
        await useCases.cancelReservationUseCase.execute(id);
        revision.current += 1;
        setReservations((current) => current.filter((item) => item.id !== id));
        await refresh().catch(() => {});
      } finally {
        setCancelingId(null);
      }
    },
    [useCases, refresh]
  );

  const printReservationReceipt = useCallback(
    (reservation: Reservation) => printService.printReservationReceipt({ parking: config, reservation }),
    [config]
  );

  const value = useMemo<ReservationsContextValue>(
    () => ({
      reservations,
      loading,
      creating,
      cancelingId,
      createReservation,
      cancelReservation,
      printReservationReceipt,
      refresh,
    }),
    [reservations, loading, creating, cancelingId, createReservation, cancelReservation, printReservationReceipt, refresh]
  );

  return <ReservationsContext.Provider value={value}>{children}</ReservationsContext.Provider>;
}

export function useReservations(): ReservationsContextValue {
  const context = useContext(ReservationsContext);
  if (!context) {
    throw new Error("useReservations deve ser usado dentro de um ReservationsProvider");
  }
  return context;
}
