import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus } from "react-native";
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

// Não há realtime (WebSocket/push) no backend — um operador no celular e
// outro na web (ex: dono + esposa em dispositivos diferentes, mesma conta)
// só se enxergam através desse poll. 5s é rápido o bastante pra parecer
// instantâneo sem gerar carga real num app de estacionamento de porte
// pequeno (mesmo padrão do NotificationsContext, intervalo mais curto aqui
// porque entradas/saídas são o dado mais sensível a atraso).
const TICKETS_POLL_INTERVAL_MS = 5000;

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
  paymentMethod: PaymentMethod | null,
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
  returningPlates: Set<string>;
  finalizingIds: string[];
  cancelingEntryId: string | null;
  registering: boolean;
  registerEntry: (input: NewTicketInput) => Promise<Ticket>;
  finalizeTicket: (id: string, paymentMethod: PaymentMethod | null, useCieloTerminal?: boolean) => Promise<Ticket>;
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
  const { config, ensureConfig } = useParkingConfig();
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
  const [returningPlates, setReturningPlates] = useState<Set<string>>(new Set());
  const [finalizingIds, setFinalizingIds] = useState<string[]>([]);
  const [cancelingEntryId, setCancelingEntryId] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);

  // O provider só é montado dentro da área "(tabs)", já protegida por login
  // (ver app/_layout.tsx), então accountId está presente na prática — o null
  // só cobre o instante entre logout e o redirecionamento para /auth.
  const useCases = useMemo(() => (accountId ? buildUseCases(accountId) : null), [accountId]);

  // Sobe a cada entrada/saída/cancelamento feito aqui. Uma leitura iniciada
  // antes da mudança traz a lista velha: se fosse aplicada, o veículo que
  // acabou de sair reaparecia no pátio (ou o que entrou sumia).
  const revision = useRef(0);

  const refresh = useCallback(async () => {
    if (!useCases) return;
    const startedAt = revision.current;
    const overview = await useCases.getDashboardOverviewUseCase.execute();
    if (startedAt !== revision.current) return;
    setTickets(overview.tickets);
    setAccumulatedRevenue(overview.accumulatedRevenue);
    setTodayRevenue(overview.todayRevenue);
    setYesterdayRevenue(overview.yesterdayRevenue);
    setTodayEntriesCount(overview.todayEntriesCount);
    setTodayExitsCount(overview.todayExitsCount);
    setAverageStayMinutes(overview.averageStayMinutes);
    setLastExitAt(overview.lastExitAt);
    setRecentExits(overview.recentExits);
    setReturningPlates(overview.returningPlates);
    setLoading(false);
  }, [useCases]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      // Se falhar, segue "carregando" até o poll conseguir — mostrar pátio
      // vazio numa queda de internet faria parecer que os veículos sumiram.
      await refresh().catch(() => {});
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
        refresh().catch(() => {});
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  // Poll em segundo plano — garante que uma entrada/saída dada em outro
  // dispositivo apareça aqui sem precisar trazer o app pro primeiro plano
  // (o listener de AppState acima não ajuda quando as duas telas já estão
  // ativas ao mesmo tempo, ex: celular e navegador lado a lado).
  // Só busca de fato com o app/aba em primeiro plano — em segundo plano o
  // listener de AppState acima já cobre o caso (reconsulta uma vez ao
  // voltar), então pular os ciclos intermediários corta o consumo de
  // comandos no Redis sem perder a sincronização automática percebida pelo
  // usuário (ver conversa sobre limite do plano Free da Upstash).
  useEffect(() => {
    if (!useCases) return;
    const interval = setInterval(() => {
      if (appState.current !== "active") return;
      refresh().catch(() => {});
    }, TICKETS_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [useCases, refresh]);

  const registerEntry = useCallback(
    async (input: NewTicketInput) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para registrar a entrada.");
      }
      setRegistering(true);
      try {
        const ticket = await useCases.registerVehicleEntryUseCase.execute(input, config.totalSpots);
        // Insere o ticket na lista local na hora, sem esperar o refresh — igual ao
        // finalizeTicket abaixo. As estatísticas agregadas (faturamento, contagem de
        // entradas etc.) sincronizam em segundo plano, sem bloquear o operador pra
        // iniciar a próxima entrada.
        revision.current += 1;
        setTickets((current) => (current.some((item) => item.id === ticket.id) ? current : [...current, ticket]));
        refresh().catch(() => {});
        return ticket;
      } finally {
        setRegistering(false);
      }
    },
    [useCases, refresh, config.totalSpots]
  );

  const finalizeTicket = useCallback(
    async (id: string, paymentMethod: PaymentMethod | null, useCieloTerminal: boolean = false) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para finalizar o atendimento.");
      }
      // Guarda contra chamada reentrante pro MESMO ticket — sem isso, um duplo
      // toque que escapasse da trava de UI (PaymentMethodSheet) ainda podia
      // disparar dois finalize em paralelo pro mesmo id e, com useCieloTerminal,
      // cobrar a maquininha duas vezes antes do primeiro terminar.
      if (finalizingIds.includes(id)) {
        throw new Error("Essa saída já está sendo finalizada.");
      }
      // Acrescenta ao array em vez de substituir — chargeCieloSmartPayment pode ficar
      // até 2 minutos esperando a maquininha, então é real ter mais de um finalizeTicket
      // em andamento ao mesmo tempo (tickets diferentes). Um "setFinalizingIds([id])" aqui
      // apagaria o id de qualquer finalize já em andamento, reabilitando o botão dele no
      // meio da cobrança.
      setFinalizingIds((current) => (current.includes(id) ? current : [...current, id]));
      try {
        const pricing = await ensureConfig();
        // Calculado uma única vez, antes de acionar a maquininha — chargeCieloSmartPayment
        // pode ficar até 2 minutos esperando o cliente inserir/aproximar o cartão
        // (NATIVE_PAYMENT_TIMEOUT_MS). Se cada lado recalculasse "agora" no seu próprio
        // instante, o valor cobrado no cartão (calculado antes da espera) podia divergir
        // do valor gravado no ticket/comprovante (calculado depois) sempre que esse
        // intervalo cruzasse um limite de cobrança (hora cheia, tolerância etc.) — daí
        // usar o mesmo exitTime/breakdown tanto pra cobrança quanto pro registro.
        const exitTime = new Date().toISOString();

        // Forma de pagamento aqui é informativa — a cobrança de verdade normalmente
        // acontece fora do app, em outra maquininha. Só passa pela Cielo Smart
        // (cobrança eletrônica real, bloqueante) quando o operador liga explicitamente
        // "useCieloTerminal" no PaymentMethodSheet, pro caso raro de emergência sem a
        // outra maquininha à mão — se chargeCieloSmartPayment rejeitar (recusa,
        // cancelamento, timeout, sem credenciais), o finalize abaixo nunca roda e o
        // ticket continua ativo.
        let charged = false;
        let cieloProof: CieloPaymentProof | undefined;
        if (useCieloTerminal && paymentMethod && paymentMethod !== "cash") {
          const ticket = tickets.find((item) => item.id === id);
          if (!ticket) {
            throw new Error("Veículo não encontrado no pátio.");
          }
          const breakdown = calculateTicketAmount(
            pricing,
            ticket.vehicleType,
            ticket.entryTime,
            exitTime,
            ticket.billingMode ?? undefined
          );
          // Tarifa zerada (ex: vaga cortesia) — nada a cobrar na maquininha, finaliza direto.
          if (breakdown.totalAmount > 0) {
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
            pricing,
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
        revision.current += 1;
        // Remove o ticket da lista local na hora, sem esperar o refresh —
        // as estatísticas agregadas (faturamento, saídas recentes etc.)
        // sincronizam em segundo plano logo abaixo.
        setTickets((current) => current.filter((ticket) => ticket.id !== id));
        refresh().catch(() => {});
        return finalized;
      } finally {
        setFinalizingIds((current) => current.filter((finalizingId) => finalizingId !== id));
      }
    },
    [useCases, refresh, ensureConfig, tickets, finalizingIds]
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
        // Forma de pagamento não é mais perguntada no checkout (decisão do
        // usuário, 2026-12-19 — ver [[ticketpark_payment_method_optional]]):
        // finaliza com paymentMethod null, só o valor é contabilizado normalmente.
        const finalized = await useCases.finalizeTicketsUseCase.execute(ids, await ensureConfig(), null);
        revision.current += 1;
        const finalizedIds = new Set(finalized.map((ticket) => ticket.id));
        setTickets((current) => current.filter((ticket) => !finalizedIds.has(ticket.id)));
        refresh().catch(() => {});
        return finalized;
      } finally {
        setFinalizingIds((current) => current.filter((finalizingId) => !ids.includes(finalizingId)));
      }
    },
    [useCases, refresh, ensureConfig]
  );

  const cancelEntry = useCallback(
    async (id: string) => {
      if (!useCases) {
        throw new Error("Nenhuma conta autenticada para cancelar o check-in.");
      }
      setCancelingEntryId(id);
      try {
        await useCases.cancelTicketEntryUseCase.execute(id);
        revision.current += 1;
        // Mesmo padrão do finalizeTicket/registerEntry: remove da lista local na
        // hora, sincroniza os agregados em segundo plano.
        setTickets((current) => current.filter((ticket) => ticket.id !== id));
        refresh().catch(() => {});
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
      returningPlates,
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
      returningPlates,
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
