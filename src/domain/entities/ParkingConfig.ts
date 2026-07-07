import { VehicleType } from "@/domain/entities/Ticket";

export interface ParkingConfig {
  name: string;
  cnpj: string;
  carRate: number;
  motorcycleRate: number;
  footerMessage: string;
}

export const DEFAULT_PARKING_CONFIG: ParkingConfig = {
  name: "TicketPark Estacionamento",
  cnpj: "12.345.678/0001-90",
  carRate: 70,
  motorcycleRate: 40,
  footerMessage: "Obrigado pela preferência! Volte sempre.",
};

export function getRateForVehicleType(
  config: Pick<ParkingConfig, "carRate" | "motorcycleRate">,
  vehicleType: VehicleType
): number {
  return vehicleType === "car" ? config.carRate : config.motorcycleRate;
}
