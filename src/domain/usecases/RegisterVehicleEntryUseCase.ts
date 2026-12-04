import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";
import { normalizePlate } from "@/shared/utils/formatters";

export class RegisterVehicleEntryUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  /**
   * `totalSpots` vem de ParkingConfig — 0 significa "não configurado" (ver
   * ParkingConfig.ts), então nesse caso a checagem de capacidade é pulada em
   * vez de bloquear toda entrada.
   */
  async execute(input: NewTicketInput, totalSpots: number): Promise<Ticket> {
    const activeTickets = await this.ticketRepository.getActiveTickets();

    // Sem isso, o Dashboard mostrava "0 vagas livres" com o anel de ocupação
    // em 100%, mas a Entrada continuava aceitando novas entradas
    // indefinidamente — o limite configurado era só decorativo.
    if (totalSpots > 0 && activeTickets.length >= totalSpots) {
      throw new Error("Pátio sem vagas livres. Dê saída em algum veículo antes de registrar uma nova entrada.");
    }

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
