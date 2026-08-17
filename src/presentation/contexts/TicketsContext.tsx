import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus, Platform } from "react-native";
import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";
import { PeriodReport } from "@/domain/entities/Report";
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
  ExitReceiptData,
  NativePrintAdapter,
  PeriodReportPrintOptions,
  PrintResult,
  PrintService,
  PrinterPaperWidth,
  WebPrintAdapter,
} from "@/data/services/PrintService";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useAuth } from "@/presentation/contexts/AuthContext";

// Na web, abre o diálogo de impressão do navegador; no app nativo (iOS/
// Android), usa o diálogo de impressão/compartilhamento do próprio sistema
// via expo-print — ambos renderizam o mesmo comprovante estilizado.
const printService = new PrintService(Platform.OS === "web" ? new WebPrintAdapter() : new NativePrintAdapter());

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
  finalizeTicket: (id: string) => Promise<Ticket>;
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

  const refresh = useCallback(async () => {
    if (!useCases) return;
    const overview = await useCases.getDashboardOverviewUseCase.execute();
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
      await refresh();
      setLoading(false);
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
        refresh();
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  const registerEntry = useCallback(
    async (input: NewTicketInput) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para registrar a entrada.");
      }
      setRegistering(true);
      try {
        const ticket = await useCases.registerVehicleEntryUseCase.execute(input);
        await refresh();
        return ticket;
      } finally {
        setRegistering(false);
      }
    },
    [useCases, refresh]
  );

  const finalizeTicket = useCallback(
    async (id: string) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para finalizar o atendimento.");
      }
      setFinalizingIds([id]);
      try {
        // Sem seleção de forma de pagamento no app — essa opção só faz
        // sentido com uma máquina de cartão integrada, que ainda não existe.
        const finalized = await useCases.finalizeTicketUseCase.execute(id, config, null);
        // Remove o ticket da lista local na hora, sem esperar o refresh —
        // as estatísticas agregadas (faturamento, saídas recentes etc.)
        // sincronizam em segundo plano logo abaixo.
        setTickets((current) => current.filter((ticket) => ticket.id !== id));
        refresh().catch(() => {});
        return finalized;
      } finally {
        setFinalizingIds([]);
      }
    },
    [useCases, refresh, config]
  );

  const finalizeTickets = useCallback(
    async (ids: string[]) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para finalizar o atendimento.");
      }
      setFinalizingIds(ids);
      try {
        const finalized = await useCases.finalizeTicketsUseCase.execute(ids, config, null);
        const finalizedIds = new Set(finalized.map((ticket) => ticket.id));
        setTickets((current) => current.filter((ticket) => !finalizedIds.has(ticket.id)));
        refresh().catch(() => {});
        return finalized;
      } finally {
        setFinalizingIds([]);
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
