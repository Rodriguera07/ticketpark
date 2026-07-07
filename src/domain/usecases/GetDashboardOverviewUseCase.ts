import { DashboardOverview } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";
import { endOfDay, startOfDay } from "@/shared/utils/formatters";

export class GetDashboardOverviewUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  async execute(): Promise<DashboardOverview> {
    const now = new Date();
    const [tickets, accumulatedRevenue, closedToday] = await Promise.all([
      this.ticketRepository.getActiveTickets(),
      this.ticketRepository.getAccumulatedRevenue(),
      this.ticketRepository.getTicketsClosedBetween(startOfDay(now), endOfDay(now)),
    ]);

    const todayRevenue = closedToday.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0);
    const lastExitAt = closedToday.reduce<string | null>((latest, ticket) => {
      if (!ticket.exitTime) return latest;
      if (!latest || new Date(ticket.exitTime) > new Date(latest)) return ticket.exitTime;
      return latest;
    }, null);
    const averageStayMinutes = closedToday.length
      ? closedToday.reduce((sum, ticket) => {
          const exit = ticket.exitTime ? new Date(ticket.exitTime).getTime() : Date.now();
          return sum + (exit - new Date(ticket.entryTime).getTime()) / 60000;
        }, 0) / closedToday.length
      : null;

    return {
      tickets,
      vehiclesCount: tickets.length,
      accumulatedRevenue,
      todayRevenue,
      todayExitsCount: closedToday.length,
      averageStayMinutes,
      lastExitAt,
    };
  }
}
