import { NewReservationInput, Reservation } from "@/domain/entities/Reservation";
import { Ticket } from "@/domain/entities/Ticket";
import { IReservationRepository } from "@/domain/repositories/IReservationRepository";
import { normalizePlate, todayInBrazil } from "@/shared/utils/formatters";

export class CreateReservationUseCase {
  constructor(private readonly reservationRepository: IReservationRepository) {}

  /**
   * `activeTickets` e `existingReservations` vêm de quem chama (ver
   * ReservationsContext) em vez de serem buscados aqui — ambos já estão
   * carregados no app nesse ponto (TicketsContext/ReservationsContext), então
   * reusar evita mais duas idas ao servidor só pra validar.
   */
  async execute(
    input: NewReservationInput,
    existingReservations: Reservation[],
    activeTickets: Ticket[]
  ): Promise<Reservation> {
    const normalizedPlate = normalizePlate(input.plate);

    // Só bloqueia reserva para HOJE de um carro que já está no pátio. Para uma
    // data futura é legítimo (cliente estacionado marcando a volta) — é o que
    // o botão "Reservar para este veículo" do Painel faz.
    const alreadyActive = input.scheduledDate <= todayInBrazil() && activeTickets.some(
      (ticket) => ticket.status === "active" && normalizePlate(ticket.plate) === normalizedPlate
    );
    if (alreadyActive) {
      throw new Error("Este veículo já está no pátio hoje. Escolha uma data futura para a reserva.");
    }

    // Sem isso, a mesma placa podia ser reservada duas vezes pro mesmo dia —
    // a ativação automática (reservationActivation.ts) criaria dois tickets
    // ativos pro mesmo carro quando a data chegasse.
    const duplicateReservation = existingReservations.some(
      (reservation) =>
        normalizePlate(reservation.plate) === normalizedPlate && reservation.scheduledDate === input.scheduledDate
    );
    if (duplicateReservation) {
      throw new Error("Já existe uma reserva para esta placa nesta data.");
    }

    return this.reservationRepository.create(input);
  }
}
