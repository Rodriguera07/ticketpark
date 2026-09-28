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
  // Snapshot do modelo de cobrança aplicado na saída — grava o resultado do
  // cálculo (não só o total) para o comprovante e o histórico continuarem
  // corretos mesmo que o operador altere as tarifas depois.
  billingMode: BillingMode | null;
  baseAmount: number | null;
  additionalAmount: number | null;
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
}
