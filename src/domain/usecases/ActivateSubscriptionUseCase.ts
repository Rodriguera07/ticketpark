import { Subscription } from "@/domain/entities/Subscription";
import { ISubscriptionRepository } from "@/domain/repositories/ISubscriptionRepository";

export class ActivateSubscriptionUseCase {
  constructor(private readonly subscriptionRepository: ISubscriptionRepository) {}

  execute(accountId: string, chargeId: string): Promise<Subscription> {
    return this.subscriptionRepository.activateMonthlySubscription(accountId, chargeId);
  }
}
