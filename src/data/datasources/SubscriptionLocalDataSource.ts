import AsyncStorage from "@react-native-async-storage/async-storage";
import { Subscription } from "@/domain/entities/Subscription";

const KEYS = {
  installDate: "@ticketpark:install_date",
  subscriptionCache: "@ticketpark:subscription_cache",
} as const;

interface SubscriptionCache {
  subscription: Subscription;
  lastVerifiedAt: string;
}

export class SubscriptionLocalDataSource {
  async getOrCreateInstallDate(): Promise<Date> {
    const stored = await AsyncStorage.getItem(KEYS.installDate);
    if (stored) {
      return new Date(stored);
    }

    const now = new Date();
    await AsyncStorage.setItem(KEYS.installDate, now.toISOString());
    return now;
  }

  /** Última resposta do servidor guardada localmente, só para uso como cache. */
  async getCachedSubscription(): Promise<SubscriptionCache | null> {
    const stored = await AsyncStorage.getItem(KEYS.subscriptionCache);
    return stored ? (JSON.parse(stored) as SubscriptionCache) : null;
  }

  async cacheSubscription(subscription: Subscription): Promise<void> {
    const cache: SubscriptionCache = { subscription, lastVerifiedAt: new Date().toISOString() };
    await AsyncStorage.setItem(KEYS.subscriptionCache, JSON.stringify(cache));
  }

  async clearCache(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.subscriptionCache);
  }
}
