import { PaymentMethod, VehicleType } from "@/domain/entities/Ticket";

export interface VehicleTypeBreakdown {
  vehicleType: VehicleType;
  count: number;
  revenue: number;
}

export interface PaymentMethodBreakdown {
  paymentMethod: PaymentMethod;
  count: number;
  revenue: number;
}

export interface DailyRevenue {
  /** Data local no formato "YYYY-MM-DD" (não UTC — ver GetPeriodReportUseCase). */
  date: string;
  weekdayLabel: string;
  revenue: number;
}

export interface RevenueOutlier {
  plate: string;
  entryTime: string;
  exitTime: string;
  amount: number;
  stayDays: number;
  /** Participação (0 a 1) do ticket no faturamento total do período. */
  revenueShare: number;
}

export interface PeriodReportExit {
  plate: string;
  vehicleType: VehicleType;
  entryTime: string;
  exitTime: string;
  amount: number;
  paymentMethod: PaymentMethod | null;
  // true só quando cobrado de verdade na maquininha Cielo Smart (ver
  // Ticket.chargedViaCieloTerminal) — distingue de pagamento combinado por
  // fora do app, que antes aparecia igual em qualquer relatório.
  chargedViaCieloTerminal: boolean;
}

export interface PeriodReport {
  startDate: string;
  endDate: string;
  vehiclesCount: number;
  carCount: number;
  motorcycleCount: number;
  totalRevenue: number;
  averageTicketAmount: number;
  medianTicketAmount: number;
  averageStayMinutes: number;
  medianStayMinutes: number;
  /** Só entradas com count > 0. */
  byVehicleType: VehicleTypeBreakdown[];
  /** Só métodos com count > 0. */
  byPaymentMethod: PaymentMethodBreakdown[];
  /** Uma entrada por dia corrido no intervalo selecionado, ordem ascendente. */
  dailyRevenue: DailyRevenue[];
  outlier: RevenueOutlier | null;
  /** Sempre populado — a UI/impressão decidem se mostram a lista detalhada. */
  exits: PeriodReportExit[];
}
