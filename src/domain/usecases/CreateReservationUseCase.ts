import { NewReservationInput, Reservation } from "@/domain/entities/Reservation";
import { Ticket } from "@/domain/entities/Ticket";
import { IReservationRepository } from "@/domain/repositories/IReservationRepository";
import { normalizePlate } from "@/shared/utils/formatters";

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

    // Sem isso, dava pra "reservar" um carro que já estava estacionado —
    // a reserva nunca ia ser ativada (RegisterVehicleEntryUseCase já bloqueia
    // entrada duplicada), só ficava pendurada na lista sem nunca se resolver.
    const alreadyActive = activeTickets.some(
      (ticket) => ticket.status === "active" && normalizePlate(ticket.plate) === normalizedPlate
    );
    if (alreadyActive) {
      throw new Error("Este veículo já está ativo no pátio. Não é possível reservar uma placa que já entrou.");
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
