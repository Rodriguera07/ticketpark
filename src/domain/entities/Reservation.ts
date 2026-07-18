import { VehicleType } from "@/domain/entities/Ticket";

export interface Reservation {
  id: string;
  plate: string;
  vehicleModel?: string;
  vehicleType: VehicleType;
  // Data agendada da entrada, formato "yyyy-MM-dd" (sem horário — a reserva
  // vale para o dia inteiro, não um horário exato).
  scheduledDate: string;
  createdAt: string;
}

export interface NewReservationInput {
  plate: string;
  vehicleModel?: string;
  vehicleType: VehicleType;
  scheduledDate: string;
}
