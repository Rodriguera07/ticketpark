import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { IParkingConfigRepository } from "@/domain/repositories/IParkingConfigRepository";
import { ParkingConfigApiDataSource } from "@/data/datasources/ParkingConfigApiDataSource";

export class ParkingConfigRepositoryImpl implements IParkingConfigRepository {
  constructor(private readonly dataSource: ParkingConfigApiDataSource) {}

  getConfig(): Promise<ParkingConfig> {
    return this.dataSource.getConfig();
  }

  async saveConfig(config: ParkingConfig): Promise<ParkingConfig> {
    await this.dataSource.saveConfig(config);
    return config;
  }
}
