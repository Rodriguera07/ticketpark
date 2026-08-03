import { PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class FinalizeTicketsUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  execute(ticketIds: string[], pricingConfig: PricingConfigInput, paymentMethod: PaymentMethod | null = null): Promise<Ticket[]> {
    return this.ticketRepository.finalizeTickets(ticketIds, pricingConfig, paymentMethod);
  }
}
