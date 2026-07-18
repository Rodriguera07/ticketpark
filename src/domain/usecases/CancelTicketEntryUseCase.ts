import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class CancelTicketEntryUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  execute(ticketId: string): Promise<void> {
    return this.ticketRepository.cancelEntry(ticketId);
  }
}
