import { createContext, useCallback, useContext, useEffect, useMemo, useState, PropsWithChildren } from "react";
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
  // sem esperar o próximo refresh independente do TicketsContext.
  const { refresh: refreshTickets } = useTickets();

  const [loading, setLoading] = useState(true);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [creating, setCreating] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);

  const useCases = useMemo(() => (accountId ? buildUseCases(accountId) : null), [accountId]);

  const refresh = useCallback(async () => {
    if (!useCases) return;
    const list = await useCases.listReservationsUseCase.execute();
    setReservations(list);
    await refreshTickets();
  }, [useCases, refreshTickets]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        if (useCases) {
          const list = await useCases.listReservationsUseCase.execute();
          setReservations(list);
        }
      } catch {
        // Offline/servidor indisponível: mantém a lista vazia sem derrubar o app.
      } finally {
        setLoading(false);
      }
    })();
  }, [useCases]);

  const createReservation = useCallback(
    async (input: NewReservationInput) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para criar a reserva.");
      }
      setCreating(true);
      try {
        const reservation = await useCases.createReservationUseCase.execute(input);
        await refresh();
        return reservation;
      } finally {
        setCreating(false);
      }
    },
    [useCases, refresh]
  );

  const cancelReservation = useCallback(
    async (id: string) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para cancelar a reserva.");
      }
      setCancelingId(id);
      try {
        await useCases.cancelReservationUseCase.execute(id);
        await refresh();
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
