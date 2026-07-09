import { Subscription, createEmptySubscription } from "@/domain/entities/Subscription";
import { ISubscriptionRepository } from "@/domain/repositories/ISubscriptionRepository";
import { SubscriptionLocalDataSource } from "@/data/datasources/SubscriptionLocalDataSource";
import { SubscriptionApiClient } from "@/data/services/SubscriptionApiClient";
import { SUBSCRIPTION_OFFLINE_GRACE_MS } from "@/shared/constants/auth";

export class SubscriptionRepositoryImpl implements ISubscriptionRepository {
  constructor(
    private readonly dataSource: SubscriptionLocalDataSource,
    private readonly apiClient: SubscriptionApiClient = new SubscriptionApiClient()
  ) {}

  getInstallDate(): Promise<Date> {
    return this.dataSource.getOrCreateInstallDate();
  }

  async getSubscription(accountId: string): Promise<Subscription> {
    try {
      const subscription = await this.apiClient.getStatus(accountId);
      await this.dataSource.cacheSubscription(subscription);
      return subscription;
    } catch {
      // Sem rede/servidor indisponível: usa o último status verificado com o
      // servidor, mas só dentro de uma janela curta de tolerância — passado
      // esse prazo, trata como não verificado (mais seguro que confiar
      // indefinidamente num cache que pode ter sido adulterado).
      const cached = await this.dataSource.getCachedSubscription();
      if (!cached) {
        return createEmptySubscription();
      }

      const staleMs = Date.now() - new Date(cached.lastVerifiedAt).getTime();
      return staleMs <= SUBSCRIPTION_OFFLINE_GRACE_MS ? cached.subscription : createEmptySubscription();
    }
  }

  async activateMonthlySubscription(accountId: string, chargeId: string): Promise<Subscription> {
    // O servidor reverifica a cobrança direto no Mercado Pago antes de
    // ativar — o app não decide isso sozinho, só repassa o que o servidor
    // confirmou.
    const subscription = await this.apiClient.activate(accountId, chargeId);
    await this.dataSource.cacheSubscription(subscription);
    return subscription;
  }
}
