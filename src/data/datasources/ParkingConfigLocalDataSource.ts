import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_PARKING_CONFIG, ParkingConfig } from "@/domain/entities/ParkingConfig";

const KEY = "@ticketpark:parking_config";

export class ParkingConfigLocalDataSource {
  async getConfig(): Promise<ParkingConfig> {
    const stored = await AsyncStorage.getItem(KEY);
    if (!stored) {
      return DEFAULT_PARKING_CONFIG;
    }
    return { ...DEFAULT_PARKING_CONFIG, ...JSON.parse(stored) } as ParkingConfig;
  }

  async saveConfig(config: ParkingConfig): Promise<void> {
    await AsyncStorage.setItem(KEY, JSON.stringify(config));
  }
}
