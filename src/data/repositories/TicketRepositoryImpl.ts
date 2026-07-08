import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";
import { PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";
import { TicketLocalDataSource } from "@/data/datasources/TicketLocalDataSource";

export class TicketRepositoryImpl implements ITicketRepository {
  constructor(private readonly dataSource: TicketLocalDataSource) {}

  getActiveTickets(): Promise<Ticket[]> {
    return this.dataSource.getActiveTickets();
  }

  getAccumulatedRevenue(): Promise<number> {
    return this.dataSource.getAccumulatedRevenue();
  }

  getTicketById(id: string): Promise<Ticket | null> {
    return this.dataSource.getTicketById(id);
  }

  getTicketsClosedBetween(startDate: Date, endDate: Date): Promise<Ticket[]> {
    return this.dataSource.getTicketsClosedBetween(startDate, endDate);
  }

  getClosedTickets(): Promise<Ticket[]> {
    return this.dataSource.getClosedTickets();
  }

  registerEntry(input: NewTicketInput): Promise<Ticket> {
    return this.dataSource.registerEntry(input);
  }

  finalizeTicket(id: string, pricingConfig: PricingConfigInput): Promise<Ticket> {
    return this.dataSource.finalizeTicket(id, pricingConfig);
  }
}
