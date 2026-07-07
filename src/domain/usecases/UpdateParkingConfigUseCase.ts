import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { IParkingConfigRepository } from "@/domain/repositories/IParkingConfigRepository";

export class UpdateParkingConfigUseCase {
  constructor(private readonly parkingConfigRepository: IParkingConfigRepository) {}

  execute(config: ParkingConfig): Promise<ParkingConfig> {
    return this.parkingConfigRepository.saveConfig(config);
  }
}
