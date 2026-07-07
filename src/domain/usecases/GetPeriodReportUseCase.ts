import { PeriodReport } from "@/domain/entities/Report";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class GetPeriodReportUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  async execute(startDate: Date, endDate: Date): Promise<PeriodReport> {
    const tickets = await this.ticketRepository.getTicketsClosedBetween(startDate, endDate);

    const carCount = tickets.filter((ticket) => ticket.vehicleType === "car").length;
    const motorcycleCount = tickets.filter((ticket) => ticket.vehicleType === "motorcycle").length;
    const totalRevenue = tickets.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0);

    return {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      vehiclesCount: tickets.length,
      carCount,
      motorcycleCount,
      totalRevenue,
    };
  }
}
