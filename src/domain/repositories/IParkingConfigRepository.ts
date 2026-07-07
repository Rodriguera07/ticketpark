import { ParkingConfig } from "@/domain/entities/ParkingConfig";

export interface IParkingConfigRepository {
  getConfig(): Promise<ParkingConfig>;
  saveConfig(config: ParkingConfig): Promise<ParkingConfig>;
}
