import { PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class FinalizeTicketUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  execute(ticketId: string, pricingConfig: PricingConfigInput, paymentMethod: PaymentMethod | null = null): Promise<Ticket> {
    return this.ticketRepository.finalizeTicket(ticketId, pricingConfig, paymentMethod);
  }
}
