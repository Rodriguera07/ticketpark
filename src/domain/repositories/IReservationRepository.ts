import { NewReservationInput, Reservation } from "@/domain/entities/Reservation";

export interface IReservationRepository {
  list(): Promise<Reservation[]>;
  create(input: NewReservationInput): Promise<Reservation>;
  cancel(id: string): Promise<void>;
}
