import { CieloPaymentProof, PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class FinalizeTicketUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  execute(
    ticketId: string,
    pricingConfig: PricingConfigInput,
    paymentMethod: PaymentMethod | null = null,
    exitTime?: string,
    cieloProof?: CieloPaymentProof
  ): Promise<Ticket> {
    return this.ticketRepository.finalizeTicket(ticketId, pricingConfig, paymentMethod, exitTime, cieloProof);
  }
}
