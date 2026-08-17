import { Subscription } from "@/domain/entities/Subscription";

export interface ISubscriptionRepository {
  getInstallDate(): Promise<Date>;
  getSubscription(accountId: string): Promise<Subscription>;
  activateSubscription(accountId: string, chargeId: string): Promise<Subscription>;
}
