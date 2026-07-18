import { IReservationRepository } from "@/domain/repositories/IReservationRepository";

export class CancelReservationUseCase {
  constructor(private readonly reservationRepository: IReservationRepository) {}

  execute(id: string): Promise<void> {
    return this.reservationRepository.cancel(id);
  }
}
