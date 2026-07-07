import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { Ticket } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class FinalizeTicketUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  execute(ticketId: string, rates: Pick<ParkingConfig, "carRate" | "motorcycleRate">): Promise<Ticket> {
    return this.ticketRepository.finalizeTicket(ticketId, rates);
  }
}
