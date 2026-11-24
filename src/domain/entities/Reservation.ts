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
  // Ordem de criação: 1 = primeira reserva feita, 2 = segunda, etc. Fica
  // gravado na reserva (não muda se uma anterior for cancelada).
  number?: number;
}

export interface NewReservationInput {
  plate: string;
  vehicleModel?: string;
  vehicleType: VehicleType;
  scheduledDate: string;
}
