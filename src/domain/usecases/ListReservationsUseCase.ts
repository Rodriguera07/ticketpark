import { Reservation } from "@/domain/entities/Reservation";
import { IReservationRepository } from "@/domain/repositories/IReservationRepository";

export class ListReservationsUseCase {
  constructor(private readonly reservationRepository: IReservationRepository) {}

  execute(): Promise<Reservation[]> {
    return this.reservationRepository.list();
  }
}
