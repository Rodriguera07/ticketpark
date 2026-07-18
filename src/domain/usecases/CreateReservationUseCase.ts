import { NewReservationInput, Reservation } from "@/domain/entities/Reservation";
import { IReservationRepository } from "@/domain/repositories/IReservationRepository";

export class CreateReservationUseCase {
  constructor(private readonly reservationRepository: IReservationRepository) {}

  execute(input: NewReservationInput): Promise<Reservation> {
    return this.reservationRepository.create(input);
  }
}
