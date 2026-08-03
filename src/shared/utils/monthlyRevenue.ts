import { PeriodReport } from "@/domain/entities/Report";
import { endOfMonth, shortMonthLabel, startOfMonth } from "@/shared/utils/formatters";

export interface MonthlyRevenuePoint {
  label: string;
  revenue: number;
  isCurrentMonth: boolean;
}

/**
 * Monta a série "faturamento por mês" dos últimos `monthsBack` meses
 * (incluindo o atual) reaproveitando GetPeriodReportUseCase — um call por
 * mês, em paralelo, sem precisar de um endpoint dedicado de agregação.
 */
export async function getMonthlyRevenueSeries(
  getPeriodReport: (startDate: Date, endDate: Date) => Promise<PeriodReport>,
  monthsBack = 6
): Promise<MonthlyRevenuePoint[]> {
  const now = new Date();
  const months = Array.from({ length: monthsBack }, (_, index) => {
    const offset = monthsBack - 1 - index;
    return new Date(now.getFullYear(), now.getMonth() - offset, 1);
  });

  const reports = await Promise.all(months.map((month) => getPeriodReport(startOfMonth(month), endOfMonth(month))));

  return months.map((month, index) => ({
    label: shortMonthLabel(month),
    revenue: reports[index].totalRevenue,
    isCurrentMonth: month.getMonth() === now.getMonth() && month.getFullYear() === now.getFullYear(),
  }));
}
