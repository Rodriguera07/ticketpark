import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus, Platform } from "react-native";
import { CieloPaymentProof, NewTicketInput, PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { calculateTicketAmount, PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { PeriodReport } from "@/domain/entities/Report";
import { chargeCieloSmartPayment } from "@/data/services/CieloSmartPaymentService";
import { GetDashboardOverviewUseCase } from "@/domain/usecases/GetDashboardOverviewUseCase";
import { FinalizeTicketUseCase } from "@/domain/usecases/FinalizeTicketUseCase";
import { FinalizeTicketsUseCase } from "@/domain/usecases/FinalizeTicketsUseCase";
import { CancelTicketEntryUseCase } from "@/domain/usecases/CancelTicketEntryUseCase";
import { ReprintReceiptUseCase } from "@/domain/usecases/ReprintReceiptUseCase";
import { RegisterVehicleEntryUseCase } from "@/domain/usecases/RegisterVehicleEntryUseCase";
import { GetPeriodReportUseCase } from "@/domain/usecases/GetPeriodReportUseCase";
import { GetTicketHistoryUseCase } from "@/domain/usecases/GetTicketHistoryUseCase";
import { TicketApiDataSource } from "@/data/datasources/TicketApiDataSource";
import { TicketRepositoryImpl } from "@/data/repositories/TicketRepositoryImpl";
import {
  createPrintService,
  ExitReceiptData,
  PeriodReportPrintOptions,
  PrintResult,
  PrinterPaperWidth,
} from "@/data/services/PrintService";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useAuth } from "@/presentation/contexts/AuthContext";

const printService = createPrintService();

/**
 * Erro específico pra quando chargeCieloSmartPayment confirmou o pagamento mas o
 * registro da saída falhou mesmo assim (mesmo após finalizePersistWithRetry) — quem
 * pega esse erro (DashboardScreen) precisa saber que não é uma recusa de pagamento
 * pra não convidar o operador a cobrar de novo.
 */
export class TicketFinalizePersistError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TicketFinalizePersistError";
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const FINALIZE_PERSIST_RETRIES = 3;
const FINALIZE_PERSIST_RETRY_DELAY_MS = 1500;

/**
 * Reexecuta só o registro da saída (nunca a cobrança) quando o pagamento já foi
 * confirmado na maquininha antes de chamar essa função — nesse ponto o dinheiro já
 * saiu do cliente, então uma falha de rede aqui não pode virar "tenta de novo" na
 * tela (isso recobraria o cartão). exitTime já veio fixo de finalizeTicket, então
 * cada tentativa recalcula exatamente o mesmo valor/breakdown — reenviar é
 * idempotente mesmo se uma tentativa anterior já tiver sido persistida.
 */
async function finalizePersistWithRetry(
  finalizeTicketUseCase: FinalizeTicketUseCase,
  id: string,
  config: PricingConfigInput,
  paymentMethod: PaymentMethod,
  exitTime: string,
  cieloProof?: CieloPaymentProof
): Promise<Ticket> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= FINALIZE_PERSIST_RETRIES; attempt++) {
    try {
      return await finalizeTicketUseCase.execute(id, config, paymentMethod, exitTime, cieloProof);
    } catch (error) {
      lastError = error;
      if (attempt < FINALIZE_PERSIST_RETRIES) {
        await delay(FINALIZE_PERSIST_RETRY_DELAY_MS * attempt);
      }
    }
  }
  throw lastError;
}

// Os tickets são guardados no backend por conta (TicketApiDataSource), não
// mais isolados por AsyncStorage/aparelho — por isso os casos de uso só
// podem ser montados depois que sabemos qual conta está logada (useAuth).
function buildUseCases(accountId: string) {
  const ticketRepository = new TicketRepositoryImpl(new TicketApiDataSource(accountId));
  return {
    getDashboardOverviewUseCase: new GetDashboardOverviewUseCase(ticketRepository),
    finalizeTicketUseCase: new FinalizeTicketUseCase(ticketRepository),
    finalizeTicketsUseCase: new FinalizeTicketsUseCase(ticketRepository),
    cancelTicketEntryUseCase: new CancelTicketEntryUseCase(ticketRepository),
    reprintReceiptUseCase: new ReprintReceiptUseCase(ticketRepository),
    registerVehicleEntryUseCase: new RegisterVehicleEntryUseCase(ticketRepository),
    getPeriodReportUseCase: new GetPeriodReportUseCase(ticketRepository),
    getTicketHistoryUseCase: new GetTicketHistoryUseCase(ticketRepository),
  };
}

interface TicketsContextValue {
  tickets: Ticket[];
  loading: boolean;
  accumulatedRevenue: number;
  todayRevenue: number;
  yesterdayRevenue: number;
  todayEntriesCount: number;
  todayExitsCount: number;
  averageStayMinutes: number | null;
  lastExitAt: string | null;
  recentExits: Ticket[];
  finalizingIds: string[];
  cancelingEntryId: string | null;
  registering: boolean;
  registerEntry: (input: NewTicketInput) => Promise<Ticket>;
  finalizeTicket: (id: string, paymentMethod: PaymentMethod) => Promise<Ticket>;
  finalizeTickets: (ids: string[]) => Promise<Ticket[]>;
  cancelEntry: (id: string) => Promise<void>;
  reprintReceipt: (id: string) => Promise<Ticket>;
  printEntryReceipt: (ticket: Ticket) => Promise<PrintResult>;
  printExitReceipt: (ticket: ExitReceiptData["ticket"]) => Promise<PrintResult>;
  getPeriodReport: (startDate: Date, endDate: Date) => Promise<PeriodReport>;
  printPeriodReport: (
    report: PeriodReport,
    periodLabel: string,
    width?: PrinterPaperWidth,
    options?: PeriodReportPrintOptions
  ) => Promise<PrintResult>;
  exportPeriodReportPdf: (
    report: PeriodReport,
    periodLabel: string,
    width?: PrinterPaperWidth,
    options?: PeriodReportPrintOptions
  ) => Promise<PrintResult>;
  getTicketHistory: () => Promise<Ticket[]>;
  refresh: () => Promise<void>;
}

const TicketsContext = createContext<TicketsContextValue | undefined>(undefined);

export function TicketsProvider({ children }: PropsWithChildren) {
  const { config } = useParkingConfig();
  const { user } = useAuth();
  const accountId = user?.id ?? null;
  const appState = useRef(AppState.currentState);
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [accumulatedRevenue, setAccumulatedRevenue] = useState(0);
  const [todayRevenue, setTodayRevenue] = useState(0);
  const [yesterdayRevenue, setYesterdayRevenue] = useState(0);
  const [todayEntriesCount, setTodayEntriesCount] = useState(0);
  const [todayExitsCount, setTodayExitsCount] = useState(0);
  const [averageStayMinutes, setAverageStayMinutes] = useState<number | null>(null);
  const [lastExitAt, setLastExitAt] = useState<string | null>(null);
  const [recentExits, setRecentExits] = useState<Ticket[]>([]);
  const [finalizingIds, setFinalizingIds] = useState<string[]>([]);
  const [cancelingEntryId, setCancelingEntryId] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);

  // O provider só é montado dentro da área "(tabs)", já protegida por login
  // (ver app/_layout.tsx), então accountId está presente na prática — o null
  // só cobre o instante entre logout e o redirecionamento para /auth.
  const useCases = useMemo(() => (accountId ? buildUseCases(accountId) : null), [accountId]);

  // Contador de mutações locais (entrada/saída otimistas): um refresh que começou antes
  // de uma mutação traria a lista velha e apagaria o veículo recém-lançado da tela.
  const mutationSeq = useRef(0);
  const refreshInFlight = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async () => {
    if (!useCases) return;
    const startedAtSeq = mutationSeq.current;
    const overview = await useCases.getDashboardOverviewUseCase.execute();
    if (startedAtSeq !== mutationSeq.current) return;
    setTickets(overview.tickets);
    setAccumulatedRevenue(overview.accumulatedRevenue);
    setTodayRevenue(overview.todayRevenue);
    setYesterdayRevenue(overview.yesterdayRevenue);
    setTodayEntriesCount(overview.todayEntriesCount);
    setTodayExitsCount(overview.todayExitsCount);
    setAverageStayMinutes(overview.averageStayMinutes);
    setLastExitAt(overview.lastExitAt);
    setRecentExits(overview.recentExits);
  }, [useCases]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        await refresh();
      } catch {
        // Sem internet/servidor fora do ar: abre o painel vazio em vez de
        // estourar erro — o próximo refresh (foco do app, ação do usuário)
        // tenta de novo.
      } finally {
        setLoading(false);
      }
    })();
  }, [refresh]);

  // Reconsulta o pátio quando o app volta para o primeiro plano, para trazer
  // entradas/saídas registradas nesse intervalo por outro dispositivo/aba
  // logado na mesma conta (o backend é compartilhado, mas não há realtime).
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const cameToForeground = appState.current.match(/inactive|background/) && nextState === "active";
      appState.current = nextState;
      if (cameToForeground) {
        refresh().catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  // Sincronização automática: sem isso, entradas/saídas feitas em outra aba/aparelho só
  // apareciam com F5. Reconsulta a cada 15s com a aba visível e ao voltar o foco na web.
  useEffect(() => {
    if (!useCases) return;
    const sync = () => {
      if (refreshInFlight.current) return;
      if (Platform.OS === "web" && typeof document !== "undefined" && document.visibilityState === "hidden") return;
      const run = refresh()
        .catch(() => undefined)
        .finally(() => {
          refreshInFlight.current = null;
        });
      refreshInFlight.current = run;
    };
    const interval = setInterval(sync, 15000);
    const cleanups: Array<() => void> = [() => clearInterval(interval)];
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("focus", sync);
      document.addEventListener("visibilitychange", sync);
      cleanups.push(() => {
        window.removeEventListener("focus", sync);
        document.removeEventListener("visibilitychange", sync);
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, [useCases, refresh]);

  const registerEntry = useCallback(
    async (input: NewTicketInput) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para registrar a entrada.");
      }
      setRegistering(true);
      try {
        const ticket = await useCases.registerVehicleEntryUseCase.execute(input);
        // Mostra o veículo na hora (entrada mais recente primeiro, como no overview) e
        // concilia totais/estatísticas em segundo plano, sem segurar a tela de entrada.
        mutationSeq.current += 1;
        setTickets((current) => [ticket, ...current.filter((item) => item.id !== ticket.id)]);
        setTodayEntriesCount((count) => count + 1);
        refresh().catch(() => undefined);
        return ticket;
      } finally {
        setRegistering(false);
      }
    },
    [useCases, refresh]
  );

  const finalizeTicket = useCallback(
    async (id: string, paymentMethod: PaymentMethod) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para finalizar o atendimento.");
      }
      // Acrescenta ao array em vez de substituir — chargeCieloSmartPayment pode ficar
      // até 2 minutos esperando a maquininha, então é real ter mais de um finalizeTicket
      // em andamento ao mesmo tempo (tickets diferentes). Um "setFinalizingIds([id])" aqui
      // apagaria o id de qualquer finalize já em andamento, reabilitando o botão dele no
      // meio da cobrança.
      setFinalizingIds((current) => (current.includes(id) ? current : [...current, id]));
      try {
        // Calculado uma única vez, antes de acionar a maquininha — chargeCieloSmartPayment
        // pode ficar até 2 minutos esperando o cliente inserir/aproximar o cartão
        // (NATIVE_PAYMENT_TIMEOUT_MS). Se cada lado recalculasse "agora" no seu próprio
        // instante, o valor cobrado no cartão (calculado antes da espera) podia divergir
        // do valor gravado no ticket/comprovante (calculado depois) sempre que esse
        // intervalo cruzasse um limite de cobrança (hora cheia, tolerância etc.) — daí
        // usar o mesmo exitTime/breakdown tanto pra cobrança quanto pro registro.
        const exitTime = new Date().toISOString();

        // Dinheiro físico não passa pela maquininha (não há transação eletrônica pra
        // confirmar). Pix/crédito/débito só liberam o veículo depois que a Cielo
        // confirma o pagamento de verdade — se chargeCieloSmartPayment rejeitar
        // (recusa, cancelamento, timeout, sem credenciais), o finalize abaixo nunca
        // roda e o ticket continua ativo.
        let charged = false;
        let cieloProof: CieloPaymentProof | undefined;
        if (paymentMethod !== "cash") {
          const ticket = tickets.find((item) => item.id === id);
          if (!ticket) {
            throw new Error("Veículo não encontrado no pátio.");
          }
          const breakdown = calculateTicketAmount(config, ticket.vehicleType, ticket.entryTime, exitTime);
          // Tarifa zerada (ex: vaga cortesia) — nada a cobrar na maquininha, finaliza direto.
          if (breakdown.totalAmount > 0) {
            // authCode/cieloCode voltam pro servidor junto do finalize (ver
            // finalizePersistWithRetry abaixo) — server/api/tickets.ts exige os dois
            // preenchidos pra aceitar uma saída fechada em Pix/crédito/débito, então sem
            // eles o registro falharia mesmo com o pagamento já confirmado aqui.
            const result = await chargeCieloSmartPayment(id, breakdown.totalAmount, paymentMethod);
            cieloProof = { authCode: result.authCode, transactionCode: result.cieloCode };
            charged = true;
          }
        }

        let finalized: Ticket;
        try {
          finalized = await finalizePersistWithRetry(
            useCases.finalizeTicketUseCase,
            id,
            config,
            paymentMethod,
            exitTime,
            cieloProof
          );
        } catch (error) {
          // O dinheiro já saiu do cliente (chargeCieloSmartPayment confirmou) e só o
          // registro da saída falhou mesmo depois de reexecutar — não deixa a tela
          // convidar o operador a tentar de novo (o que recobraria o cartão).
          if (charged) {
            throw new TicketFinalizePersistError(
              "Pagamento confirmado na maquininha, mas houve erro ao registrar a saída. NÃO cobre novamente — confira o veículo na lista antes de tentar outra vez."
            );
          }
          throw error;
        }
        // Remove o ticket da lista local na hora, sem esperar o refresh —
        // as estatísticas agregadas (faturamento, saídas recentes etc.)
        // sincronizam em segundo plano logo abaixo.
        mutationSeq.current += 1;
        setTickets((current) => current.filter((ticket) => ticket.id !== id));
        refresh().catch(() => {});
        return finalized;
      } finally {
        setFinalizingIds((current) => current.filter((finalizingId) => finalizingId !== id));
      }
    },
    [useCases, refresh, config, tickets]
  );

  const finalizeTickets = useCallback(
    async (ids: string[]) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para finalizar o atendimento.");
      }
      // Mesma lógica de acúmulo do finalizeTicket: não sobrescreve ids de outro
      // finalize (individual ou em lote) que já esteja em andamento.
      setFinalizingIds((current) => [...new Set([...current, ...ids])]);
      try {
        // Finalização em lote não abre a maquininha por veículo (seria N cobranças
        // bloqueantes em sequência) — por isso fica restrita a saídas já pagas em
        // dinheiro fora do app. Pix/crédito/débito devem ser finalizados individualmente,
        // que aciona a Cielo de verdade (ver finalizeTicket acima).
        const finalized = await useCases.finalizeTicketsUseCase.execute(ids, config, "cash");
        const finalizedIds = new Set(finalized.map((ticket) => ticket.id));
        mutationSeq.current += 1;
        setTickets((current) => current.filter((ticket) => !finalizedIds.has(ticket.id)));
        refresh().catch(() => {});
        return finalized;
      } finally {
        setFinalizingIds((current) => current.filter((finalizingId) => !ids.includes(finalizingId)));
      }
    },
    [useCases, refresh, config]
  );

  const cancelEntry = useCallback(
    async (id: string) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para cancelar o check-in.");
      }
      setCancelingEntryId(id);
      try {
        await useCases.cancelTicketEntryUseCase.execute(id);
        await refresh();
      } finally {
        setCancelingEntryId(null);
      }
    },
    [useCases, refresh]
  );

  const reprintReceipt = useCallback(
    (id: string) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para reimprimir o comprovante.");
      }
      return useCases.reprintReceiptUseCase.execute(id);
    },
    [useCases]
  );

  const printEntryReceipt = useCallback(
    (ticket: Ticket) => printService.printEntryReceipt({ parking: config, ticket }),
    [config]
  );

  const printExitReceipt = useCallback(
    (ticket: ExitReceiptData["ticket"]) => printService.printExitReceipt({ parking: config, ticket }),
    [config]
  );

  const getPeriodReport = useCallback(
    (startDate: Date, endDate: Date) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para consultar o relatório.");
      }
      return useCases.getPeriodReportUseCase.execute(startDate, endDate);
    },
    [useCases]
  );

  const printPeriodReport = useCallback(
    (report: PeriodReport, periodLabel: string, width?: PrinterPaperWidth, options?: PeriodReportPrintOptions) =>
      printService.printPeriodReport({ parking: config, report, periodLabel }, width, options),
    [config]
  );

  const exportPeriodReportPdf = useCallback(
    (report: PeriodReport, periodLabel: string, width?: PrinterPaperWidth, options?: PeriodReportPrintOptions) =>
      printService.exportPeriodReportPdf({ parking: config, report, periodLabel }, width, options),
    [config]
  );

  const getTicketHistory = useCallback(() => {
    if (!useCases) {
      throw new Error("Nenhuma conta autenticada para consultar o histórico.");
    }
    return useCases.getTicketHistoryUseCase.execute();
  }, [useCases]);

  const value = useMemo<TicketsContextValue>(
    () => ({
      tickets,
      loading,
      accumulatedRevenue,
      todayRevenue,
      yesterdayRevenue,
      todayEntriesCount,
      todayExitsCount,
      averageStayMinutes,
      lastExitAt,
      recentExits,
      finalizingIds,
      cancelingEntryId,
      registering,
      registerEntry,
      finalizeTicket,
      finalizeTickets,
      cancelEntry,
      reprintReceipt,
      printEntryReceipt,
      printExitReceipt,
      getPeriodReport,
      printPeriodReport,
      exportPeriodReportPdf,
      getTicketHistory,
      refresh,
    }),
    [
      tickets,
      loading,
      accumulatedRevenue,
      todayRevenue,
      yesterdayRevenue,
      todayEntriesCount,
      todayExitsCount,
      averageStayMinutes,
      lastExitAt,
      recentExits,
      finalizingIds,
      cancelingEntryId,
      registering,
      registerEntry,
      finalizeTicket,
      finalizeTickets,
      cancelEntry,
      reprintReceipt,
      printEntryReceipt,
      printExitReceipt,
      getPeriodReport,
      printPeriodReport,
      exportPeriodReportPdf,
      getTicketHistory,
      refresh,
    ]
  );

  return <TicketsContext.Provider value={value}>{children}</TicketsContext.Provider>;
}

export function useTickets(): TicketsContextValue {
  const context = useContext(TicketsContext);
  if (!context) {
    throw new Error("useTickets deve ser usado dentro de um TicketsProvider");
  }
  return context;
}
