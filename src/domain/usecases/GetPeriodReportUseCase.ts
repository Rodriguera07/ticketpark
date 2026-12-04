import {
  DailyRevenue,
  PaymentMethodBreakdown,
  PeriodReport,
  PeriodReportExit,
  RevenueOutlier,
  VehicleTypeBreakdown,
} from "@/domain/entities/Report";
import { PaymentMethod, Ticket, VehicleType } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";
import { average, median } from "@/shared/utils/stats";

// Um único ticket dominando o período (ex: um carro esquecido por semanas)
// distorce muito a leitura do faturamento — o alerta de outlier dispara
// quando ele sozinho responde por essa fatia do total.
const OUTLIER_REVENUE_SHARE_THRESHOLD = 0.4;

const VEHICLE_TYPES: VehicleType[] = ["car", "motorcycle"];
const PAYMENT_METHODS: PaymentMethod[] = ["cash", "pix", "credit", "debit"];

function localDateKey(iso: string): string {
  const date = new Date(iso);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function weekdayLabel(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(date).replace(".", "");
}

function buildVehicleTypeBreakdown(tickets: Ticket[]): VehicleTypeBreakdown[] {
  return VEHICLE_TYPES.map((vehicleType) => {
    const matching = tickets.filter((ticket) => ticket.vehicleType === vehicleType);
    return {
      vehicleType,
      count: matching.length,
      revenue: matching.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0),
    };
  }).filter((entry) => entry.count > 0);
}

function buildPaymentMethodBreakdown(tickets: Ticket[]): PaymentMethodBreakdown[] {
  return PAYMENT_METHODS.map((paymentMethod) => {
    const matching = tickets.filter((ticket) => ticket.paymentMethod === paymentMethod);
    return {
      paymentMethod,
      count: matching.length,
      revenue: matching.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0),
    };
  }).filter((entry) => entry.count > 0);
}

// Emite um bucket por dia corrido do intervalo (mesmo sem saídas naquele
// dia, fica com revenue 0) — usa a data LOCAL da saída, não
// toISOString().slice(0,10), que passa por UTC e desloca o dia em fusos
// negativos como o do Brasil.
function buildDailyRevenue(tickets: Ticket[], startDate: Date, endDate: Date): DailyRevenue[] {
  const revenueByDay = new Map<string, number>();
  for (const ticket of tickets) {
    if (!ticket.exitTime) continue;
    const key = localDateKey(ticket.exitTime);
    revenueByDay.set(key, (revenueByDay.get(key) ?? 0) + (ticket.amount ?? 0));
  }

  const days: DailyRevenue[] = [];
  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const last = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  while (cursor <= last) {
    const dateKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    days.push({
      date: dateKey,
      weekdayLabel: weekdayLabel(cursor),
      revenue: revenueByDay.get(dateKey) ?? 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function findRevenueOutlier(tickets: Ticket[], totalRevenue: number): RevenueOutlier | null {
  if (tickets.length <= 1 || totalRevenue <= 0) return null;

  const dominant = tickets.reduce((max, ticket) => ((ticket.amount ?? 0) > (max.amount ?? 0) ? ticket : max));
  const amount = dominant.amount ?? 0;
  const revenueShare = amount / totalRevenue;
  if (revenueShare < OUTLIER_REVENUE_SHARE_THRESHOLD || !dominant.exitTime) return null;

  const stayMs = new Date(dominant.exitTime).getTime() - new Date(dominant.entryTime).getTime();
  const stayDays = Math.max(1, Math.ceil(stayMs / (24 * 60 * 60 * 1000)));

  return {
    plate: dominant.plate,
    entryTime: dominant.entryTime,
    exitTime: dominant.exitTime,
    amount,
    stayDays,
    revenueShare,
  };
}

function buildExits(tickets: Ticket[]): PeriodReportExit[] {
  return tickets
    .filter((ticket): ticket is Ticket & { exitTime: string } => ticket.exitTime != null)
    .map((ticket) => ({
      plate: ticket.plate,
      vehicleType: ticket.vehicleType,
      entryTime: ticket.entryTime,
      exitTime: ticket.exitTime,
      amount: ticket.amount ?? 0,
      paymentMethod: ticket.paymentMethod,
      chargedViaCieloTerminal: ticket.chargedViaCieloTerminal,
    }))
    .sort((a, b) => new Date(a.exitTime).getTime() - new Date(b.exitTime).getTime());
}

export class GetPeriodReportUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  async execute(startDate: Date, endDate: Date): Promise<PeriodReport> {
    const tickets = await this.ticketRepository.getTicketsClosedBetween(startDate, endDate);

    const carCount = tickets.filter((ticket) => ticket.vehicleType === "car").length;
    const motorcycleCount = tickets.filter((ticket) => ticket.vehicleType === "motorcycle").length;

    const amounts = tickets.map((ticket) => ticket.amount ?? 0);
    const totalRevenue = amounts.reduce((sum, amount) => sum + amount, 0);

    const stayMinutes = tickets
      .filter((ticket) => ticket.exitTime != null)
      .map((ticket) => (new Date(ticket.exitTime as string).getTime() - new Date(ticket.entryTime).getTime()) / 60000);

    return {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      vehiclesCount: tickets.length,
      carCount,
      motorcycleCount,
      totalRevenue,
      averageTicketAmount: average(amounts),
      medianTicketAmount: median(amounts),
      averageStayMinutes: average(stayMinutes),
      medianStayMinutes: median(stayMinutes),
      byVehicleType: buildVehicleTypeBreakdown(tickets),
      byPaymentMethod: buildPaymentMethodBreakdown(tickets),
      dailyRevenue: buildDailyRevenue(tickets, startDate, endDate),
      outlier: findRevenueOutlier(tickets, totalRevenue),
      exits: buildExits(tickets),
    };
  }
}
