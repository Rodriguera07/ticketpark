import { Ticket } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";

export class ReprintReceiptUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  async execute(ticketId: string): Promise<Ticket> {
    const ticket = await this.ticketRepository.getTicketById(ticketId);
    if (!ticket) {
      throw new Error("Ticket não encontrado para reimpressão");
    }
    // A impressão em si (impressora térmica Cielo Smart ou diálogo web) acontece
    // na camada de PrintService, a partir do ticket retornado aqui — este usecase
    // só busca os dados atualizados do ticket pra reimpressão.
    return ticket;
  }
}
