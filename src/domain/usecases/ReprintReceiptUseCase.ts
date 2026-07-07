import { Ticket } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class ReprintReceiptUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  async execute(ticketId: string): Promise<Ticket> {
    const ticket = await this.ticketRepository.getTicketById(ticketId);
    if (!ticket) {
      throw new Error("Ticket não encontrado para reimpressão");
    }
    // TODO: integrar com impressora térmica (ex: Bluetooth/ESC-POS) ao sair do modo mock.
    return ticket;
  }
}
