import { CieloPaymentProof, NewTicketInput, PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class TicketRepositoryImpl implements ITicketRepository {
  constructor(private readonly dataSource: ITicketRepository) {}

  getAllTickets(): Promise<Ticket[]> {
    return this.dataSource.getAllTickets();
  }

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

  finalizeTicket(
    id: string,
    pricingConfig: PricingConfigInput,
    paymentMethod: PaymentMethod | null,
    exitTime?: string,
    cieloProof?: CieloPaymentProof
  ): Promise<Ticket> {
    return this.dataSource.finalizeTicket(id, pricingConfig, paymentMethod, exitTime, cieloProof);
  }

  finalizeTickets(ids: string[], pricingConfig: PricingConfigInput, paymentMethod: PaymentMethod | null): Promise<Ticket[]> {
    return this.dataSource.finalizeTickets(ids, pricingConfig, paymentMethod);
  }

  cancelEntry(id: string): Promise<void> {
    return this.dataSource.cancelEntry(id);
  }
}
