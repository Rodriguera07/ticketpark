export const TRIAL_DURATION_DAYS = 7;

export type PlanId = "monthly" | "quarterly" | "annual";

export interface PlanDefinition {
  price: number;
  days: number;
  label: string;
  billingSuffix: string;
  /** Selo de desconto exibido no seletor de planos do checkout — null no mensal, que é a referência. */
  savingsLabel: string | null;
}

// Mantido em sincronia manual com PLAN_TABLE em server/lib/plans.ts — o app
// e o /server são bundles/targets separados, sem import cruzado entre eles.
export const PLAN_TABLE: Record<PlanId, PlanDefinition> = {
  monthly: { price: 29.9, days: 30, label: "Mensal", billingSuffix: "/mês", savingsLabel: null },
  quarterly: {
    price: 80.73,
    days: 90,
    label: "Trimestral",
    billingSuffix: "/trimestre",
    savingsLabel: "Economize 10%",
  },
  annual: { price: 287.04, days: 365, label: "Anual", billingSuffix: "/ano", savingsLabel: "Economize 20%" },
};

export const MONTHLY_PLAN_PRICE = PLAN_TABLE.monthly.price;

export interface Subscription {
  isActive: boolean;
  planId: PlanId | null;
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
