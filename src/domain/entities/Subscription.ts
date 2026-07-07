export const TRIAL_DURATION_DAYS = 7;
export const MONTHLY_PLAN_PRICE = 29.9;

export interface Subscription {
  isActive: boolean;
  planId: "monthly" | null;
  activatedAt: string | null;
  expiresAt: string | null;
}

export const createEmptySubscription = (): Subscription => ({
  isActive: false,
  planId: null,
  activatedAt: null,
  expiresAt: null,
});

export interface TrialStatus {
  installDate: string;
  daysElapsed: number;
  daysRemaining: number;
  isTrialExpired: boolean;
  subscription: Subscription;
  isBlocked: boolean;
}
