import { createContext, useCallback, useContext, useEffect, useMemo, useState, PropsWithChildren } from "react";
import { Platform } from "react-native";
import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";
import { PeriodReport } from "@/domain/entities/Report";
import { GetDashboardOverviewUseCase } from "@/domain/usecases/GetDashboardOverviewUseCase";
import { FinalizeTicketUseCase } from "@/domain/usecases/FinalizeTicketUseCase";
import { ReprintReceiptUseCase } from "@/domain/usecases/ReprintReceiptUseCase";
import { RegisterVehicleEntryUseCase } from "@/domain/usecases/RegisterVehicleEntryUseCase";
import { GetPeriodReportUseCase } from "@/domain/usecases/GetPeriodReportUseCase";
import { GetTicketHistoryUseCase } from "@/domain/usecases/GetTicketHistoryUseCase";
import { TicketLocalDataSource } from "@/data/datasources/TicketLocalDataSource";
import { TicketRepositoryImpl } from "@/data/repositories/TicketRepositoryImpl";
import { ExitReceiptData, PrintResult, PrintService, WebPrintAdapter } from "@/data/services/PrintService";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";

// Composition root simples (sem container de DI, escopo do app não justifica).
const ticketRepository = new TicketRepositoryImpl(new TicketLocalDataSource());
const getDashboardOverviewUseCase = new GetDashboardOverviewUseCase(ticketRepository);
const finalizeTicketUseCase = new FinalizeTicketUseCase(ticketRepository);
const reprintReceiptUseCase = new ReprintReceiptUseCase(ticketRepository);
const registerVehicleEntryUseCase = new RegisterVehicleEntryUseCase(ticketRepository);
const getPeriodReportUseCase = new GetPeriodReportUseCase(ticketRepository);
const getTicketHistoryUseCase = new GetTicketHistoryUseCase(ticketRepository);
// Na web, imprime de verdade via diálogo do navegador. Fora dela, nenhum SDK
// de impressora térmica está integrado ainda (ver WebPrintAdapter em
// PrintService.ts para o motivo), então mantém o adaptador simulado.
const printService = new PrintService(Platform.OS === "web" ? new WebPrintAdapter() : undefined);

interface TicketsContextValue {
  tickets: Ticket[];
  loading: boolean;
  accumulatedRevenue: number;
  todayRevenue: number;
  todayExitsCount: number;
  averageStayMinutes: number | null;
  lastExitAt: string | null;
  recentExits: Ticket[];
  finalizingId: string | null;
  registering: boolean;
  registerEntry: (input: NewTicketInput) => Promise<Ticket>;
  finalizeTicket: (id: string) => Promise<Ticket>;
  reprintReceipt: (id: string) => Promise<Ticket>;
  printEntryReceipt: (ticket: Ticket) => Promise<PrintResult>;
  printExitReceipt: (ticket: ExitReceiptData["ticket"]) => Promise<PrintResult>;
  getPeriodReport: (startDate: Date, endDate: Date) => Promise<PeriodReport>;
  printPeriodReport: (report: PeriodReport, periodLabel: string) => Promise<PrintResult>;
  getTicketHistory: () => Promise<Ticket[]>;
  refresh: () => Promise<void>;
}

const TicketsContext = createContext<TicketsContextValue | undefined>(undefined);

export function TicketsProvider({ children }: PropsWithChildren) {
  const { config } = useParkingConfig();
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [accumulatedRevenue, setAccumulatedRevenue] = useState(0);
  const [todayRevenue, setTodayRevenue] = useState(0);
  const [todayExitsCount, setTodayExitsCount] = useState(0);
  const [averageStayMinutes, setAverageStayMinutes] = useState<number | null>(null);
  const [lastExitAt, setLastExitAt] = useState<string | null>(null);
  const [recentExits, setRecentExits] = useState<Ticket[]>([]);
  const [finalizingId, setFinalizingId] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);

  const refresh = useCallback(async () => {
    const overview = await getDashboardOverviewUseCase.execute();
    setTickets(overview.tickets);
    setAccumulatedRevenue(overview.accumulatedRevenue);
    setTodayRevenue(overview.todayRevenue);
    setTodayExitsCount(overview.todayExitsCount);
    setAverageStayMinutes(overview.averageStayMinutes);
    setLastExitAt(overview.lastExitAt);
    setRecentExits(overview.recentExits);
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const registerEntry = useCallback(
    async (input: NewTicketInput) => {
      setRegistering(true);
      try {
        const ticket = await registerVehicleEntryUseCase.execute(input);
        await refresh();
        return ticket;
      } finally {
        setRegistering(false);
      }
    },
    [refresh]
  );

  const finalizeTicket = useCallback(
    async (id: string) => {
      setFinalizingId(id);
      try {
        const finalized = await finalizeTicketUseCase.execute(id, config);
        await refresh();
        return finalized;
      } finally {
        setFinalizingId(null);
      }
    },
    [refresh, config]
  );

  const reprintReceipt = useCallback((id: string) => reprintReceiptUseCase.execute(id), []);

  const printEntryReceipt = useCallback(
    (ticket: Ticket) => printService.printEntryReceipt({ parking: config, ticket }),
    [config]
  );

  const printExitReceipt = useCallback(
    (ticket: ExitReceiptData["ticket"]) => printService.printExitReceipt({ parking: config, ticket }),
    [config]
  );

  const getPeriodReport = useCallback(
    (startDate: Date, endDate: Date) => getPeriodReportUseCase.execute(startDate, endDate),
    []
  );

  const printPeriodReport = useCallback(
    (report: PeriodReport, periodLabel: string) =>
      printService.printPeriodReport({ parking: config, report, periodLabel }),
    [config]
  );

  const getTicketHistory = useCallback(() => getTicketHistoryUseCase.execute(), []);

  const value = useMemo<TicketsContextValue>(
    () => ({
      tickets,
      loading,
      accumulatedRevenue,
      todayRevenue,
      todayExitsCount,
      averageStayMinutes,
      lastExitAt,
      recentExits,
      finalizingId,
      registering,
      registerEntry,
      finalizeTicket,
      reprintReceipt,
      printEntryReceipt,
      printExitReceipt,
      getPeriodReport,
      printPeriodReport,
      getTicketHistory,
      refresh,
    }),
    [
      tickets,
      loading,
      accumulatedRevenue,
      todayRevenue,
      todayExitsCount,
      averageStayMinutes,
      lastExitAt,
      recentExits,
      finalizingId,
      registering,
      registerEntry,
      finalizeTicket,
      reprintReceipt,
      printEntryReceipt,
      printExitReceipt,
      getPeriodReport,
      printPeriodReport,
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
