import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";
import { normalizePlate } from "@/shared/utils/formatters";

export class RegisterVehicleEntryUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  // Sem limite por número de vagas (decisão do usuário, 2026-12-26): o total
  // configurado em Ajustes só alimenta os indicadores do Painel.
  async execute(input: NewTicketInput): Promise<Ticket> {
    const activeTickets = await this.ticketRepository.getActiveTickets();

    // Sem isso, a mesma placa podia ser registrada duas vezes como ativa
    // (mesmo dispositivo ou outro operador) sem nenhum aviso — duplicava a
    // contagem de veículos/ocupação e deixava a saída ambígua (dois tickets
    // pro mesmo carro físico). Compara normalizado porque o valor salvo no
    // ticket é o texto digitado, não necessariamente no mesmo formato.
    const normalizedInput = normalizePlate(input.plate);
    const alreadyActive = activeTickets.some((ticket) => normalizePlate(ticket.plate) === normalizedInput);
    if (alreadyActive) {
      throw new Error("Já existe um veículo ativo no pátio com esta placa. Dê saída nele antes de registrar uma nova entrada.");
    }

    return this.ticketRepository.registerEntry(input);
  }
}
