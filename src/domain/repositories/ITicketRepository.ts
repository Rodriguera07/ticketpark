import { CieloPaymentProof, NewTicketInput, PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { PricingConfigInput } from "@/domain/entities/PricingCalculator";

export interface ITicketRepository {
  getAllTickets(): Promise<Ticket[]>;
  getActiveTickets(): Promise<Ticket[]>;
  getAccumulatedRevenue(): Promise<number>;
  getTicketById(id: string): Promise<Ticket | null>;
  getTicketsClosedBetween(startDate: Date, endDate: Date): Promise<Ticket[]>;
  getClosedTickets(): Promise<Ticket[]>;
  registerEntry(input: NewTicketInput): Promise<Ticket>;
  finalizeTicket(
    id: string,
    pricingConfig: PricingConfigInput,
    paymentMethod: PaymentMethod | null,
    exitTime?: string,
    cieloProof?: CieloPaymentProof
  ): Promise<Ticket>;
  finalizeTickets(ids: string[], pricingConfig: PricingConfigInput, paymentMethod: PaymentMethod | null): Promise<Ticket[]>;
  cancelEntry(id: string): Promise<void>;
}
