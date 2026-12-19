import { TRIAL_DURATION_DAYS, TrialStatus, createEmptySubscription } from "@/domain/entities/Subscription";
import { ISubscriptionRepository } from "@/domain/repositories/ISubscriptionRepository";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export class CheckTrialStatusUseCase {
  constructor(private readonly subscriptionRepository: ISubscriptionRepository) {}

  async execute(accountId: string | null, accountCreatedAt: string | null): Promise<TrialStatus> {
    // Data de criação da conta (servidor) é a fonte de verdade do período
    // gratuito — um mesmo período vale em qualquer navegador/aparelho. Sem
    // conta logada (ou sessão antiga sem esse campo ainda) cai de volta pra
    // data de instalação local só como fallback.
    const installDate = accountCreatedAt
      ? new Date(accountCreatedAt)
      : await this.subscriptionRepository.getInstallDate();
    const subscription = accountId
      ? await this.subscriptionRepository.getSubscription(accountId)
      : createEmptySubscription();

    const daysElapsed = Math.floor((Date.now() - installDate.getTime()) / MS_PER_DAY);
    const daysRemaining = Math.max(TRIAL_DURATION_DAYS - daysElapsed, 0);
    const isTrialExpired = daysElapsed >= TRIAL_DURATION_DAYS;

    const isSubscriptionValid =
      subscription.isActive &&
      (subscription.expiresAt === null || new Date(subscription.expiresAt).getTime() > Date.now());

    return {
      installDate: installDate.toISOString(),
      daysElapsed,
      daysRemaining,
      isTrialExpired,
      subscription,
      // Desativado 2026-12-19: app passou a ser só de uso pessoal, sem
      // paywall. Lógica original: isTrialExpired && !isSubscriptionValid.
      isBlocked: false,
    };
  }
}
