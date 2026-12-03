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
  // (CieloSmartCheckoutResult.authCode/cieloCode) quando a saída é paga em
  // Pix/crédito/débito — null pra dinheiro (não passa pela maquininha) e
  // enquanto o ticket está ativo. O servidor exige esses dois campos
  // preenchidos pra aceitar uma saída paga em cartão/Pix (ver
  // server/api/tickets.ts) — é o que fecha o bypass apontado pela
  // certificação da Cielo (não dá pra fechar sem pelo menos apresentar um
  // comprovante de transação), além de servir de referência pra contestação
  // de chargeback.
  cieloAuthCode: string | null;
  cieloTransactionCode: string | null;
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
