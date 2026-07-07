import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class RegisterVehicleEntryUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  execute(input: NewTicketInput): Promise<Ticket> {
    return this.ticketRepository.registerEntry(input);
  }
}
