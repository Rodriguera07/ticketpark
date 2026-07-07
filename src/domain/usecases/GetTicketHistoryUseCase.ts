import { Ticket } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class GetTicketHistoryUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  execute(): Promise<Ticket[]> {
    return this.ticketRepository.getClosedTickets();
  }
}
