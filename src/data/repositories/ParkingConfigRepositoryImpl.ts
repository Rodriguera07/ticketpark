import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { IParkingConfigRepository } from "@/domain/repositories/IParkingConfigRepository";
import { ParkingConfigLocalDataSource } from "@/data/datasources/ParkingConfigLocalDataSource";

export class ParkingConfigRepositoryImpl implements IParkingConfigRepository {
  constructor(private readonly dataSource: ParkingConfigLocalDataSource) {}

  getConfig(): Promise<ParkingConfig> {
    return this.dataSource.getConfig();
  }

  async saveConfig(config: ParkingConfig): Promise<ParkingConfig> {
    await this.dataSource.saveConfig(config);
    return config;
  }
}
