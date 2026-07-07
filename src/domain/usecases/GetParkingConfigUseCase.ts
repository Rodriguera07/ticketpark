import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { IParkingConfigRepository } from "@/domain/repositories/IParkingConfigRepository";

export class GetParkingConfigUseCase {
  constructor(private readonly parkingConfigRepository: IParkingConfigRepository) {}

  execute(): Promise<ParkingConfig> {
    return this.parkingConfigRepository.getConfig();
  }
}
