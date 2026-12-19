import { BillingMode } from "@/domain/entities/ParkingConfig";

export type TicketStatus = "active" | "closed";
export type VehicleType = "car" | "motorcycle";
export type PaymentMethod = "cash" | "pix" | "credit" | "debit";

/** Comprovante da transação Cielo (ver Ticket.cieloAuthCode/cieloTransactionCode). */
export interface CieloPaymentProof {
  authCode: string | null;
  transactionCode: string | null;
}

export interface Ticket {
  id: string;
  plate: string;
  vehicleModel?: string;
  vehicleType: VehicleType;
  spot?: string;
  entryTime: string;
  exitTime: string | null;
  status: TicketStatus;
  amount: number | null;
  // Modo de cobrança escolhido na entrada (NewTicketInput.billingMode) — usado
  // no cálculo da saída em vez do padrão global, pra permitir "por hora" e
  // "por período" coexistindo no mesmo pátio. Null só em tickets registrados
  // antes dessa escolha existir (ver calculateTicketAmount, que cai no padrão
  // global de ParkingConfig.billingMode nesse caso).
  billingMode: BillingMode | null;
  baseAmount: number | null;
  additionalAmount: number | null;
  // Quantidade exata de unidades excedentes (horas ou minutos, conforme
  // ParkingConfig.additionalChargeUnit) já cobradas, vinda direto de
  // PricingBreakdown.additionalUnits no momento da saída — existe pra não
  // precisar RECALCULAR isso depois (dividindo additionalAmount pela tarifa
  // atual) toda vez que o comprovante é exibido/reimpresso. Recalcular
  // quebra de duas formas: (1) imprecisão de ponto flutuante pode fazer a
  // divisão não dar um inteiro exato mesmo sem nada ter mudado, escondendo o
  // detalhamento à toa; (2) se a tarifa for editada em Ajustes depois dessa
  // saída, uma reimpressão recalcularia com a tarifa NOVA e mostraria a
  // quantidade errada. Null só em tickets ativos (ainda sem saída) ou
  // fechados antes desse campo existir.
  additionalUnits: number | null;
  // Forma de pagamento escolhida pelo operador ao dar saída — só é conhecida
  // na finalização, por isso null enquanto o ticket está ativo.
  paymentMethod: PaymentMethod | null;
  // Comprovante da transação devolvido pela maquininha Cielo Smart
  // (CieloSmartCheckoutResult.authCode/cieloCode) — só preenchido quando
  // chargedViaCieloTerminal (abaixo) é true. Null em qualquer outro caso:
  // ticket ainda ativo, dinheiro, ou forma de pagamento "informativa" porque
  // a cobrança foi feita por fora do app (decisão de produto confirmada —
  // ver payment-method-optional). Serve de referência pra contestação de
  // chargeback quando a maquininha foi mesmo usada.
  cieloAuthCode: string | null;
  cieloTransactionCode: string | null;
  // true só quando a saída foi mesmo cobrada na maquininha Cielo Smart (ver
  // TicketsContext.finalizeTicket, flag useCieloTerminal) e a cobrança foi
  // confirmada antes de fechar o ticket. false para dinheiro e para saídas
  // com pagamento combinado por fora do app. O servidor rejeita
  // (TicketValidationError, ver server/lib/ticketStore.ts) qualquer ticket
  // fechado com chargedViaCieloTerminal true mas sem cieloAuthCode/
  // cieloTransactionCode — é isso que de fato fecha o bypass apontado pela
  // certificação da Cielo (antes, nada impedia salvar esse estado).
  chargedViaCieloTerminal: boolean;
}

export interface DashboardOverview {
  tickets: Ticket[];
  vehiclesCount: number;
  accumulatedRevenue: number;
  todayRevenue: number;
  // Faturamento fechado ontem (mesmo cálculo de todayRevenue, um dia antes) —
  // alimenta o indicador de tendência do card "Faturamento hoje" no painel.
  yesterdayRevenue: number;
  todayEntriesCount: number;
  todayExitsCount: number;
  averageStayMinutes: number | null;
  lastExitAt: string | null;
  // Últimas saídas de hoje, mais recente primeiro — alimenta o painel
  // "Saídas recentes" do dashboard na web larga.
  recentExits: Ticket[];
  // Placas (normalizadas, ver normalizePlate) com pelo menos uma saída já
  // fechada no histórico da conta — identifica veículos "clientes frequentes"
  // (2ª visita em diante) nos cards do pátio, sem custar uma consulta extra:
  // deriva do mesmo allTickets já buscado para o resto do overview.
  returningPlates: Set<string>;
}

export interface NewTicketInput {
  plate: string;
  vehicleModel?: string;
  vehicleType: VehicleType;
  spot?: string;
  // Modo de cobrança escolhido pelo operador para ESTE veículo, ao dar entrada
  // — sobrescreve o padrão global (ParkingConfig.billingMode) só para este
  // ticket, pra permitir atender um carro "por hora" e outro "por período" no
  // mesmo pátio. Ver calculateTicketAmount (PricingCalculator.ts).
  billingMode: BillingMode;
}
