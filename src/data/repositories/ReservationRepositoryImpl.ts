import { NewReservationInput, Reservation } from "@/domain/entities/Reservation";
import { IReservationRepository } from "@/domain/repositories/IReservationRepository";

export class ReservationRepositoryImpl implements IReservationRepository {
  constructor(private readonly dataSource: IReservationRepository) {}

  list(): Promise<Reservation[]> {
    return this.dataSource.list();
  }

  create(input: NewReservationInput): Promise<Reservation> {
    return this.dataSource.create(input);
  }

  cancel(id: string): Promise<void> {
    return this.dataSource.cancel(id);
  }
}
