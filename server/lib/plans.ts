export type PlanId = "monthly" | "quarterly" | "annual";

interface PlanDefinition {
  price: number;
  days: number;
  label: string;
}

// Mantido em sincronia manual com PLAN_TABLE em
// src/domain/entities/Subscription.ts — duplicado porque o server não
// importa código de src/ (bundles/targets separados).
export const PLAN_TABLE: Record<PlanId, PlanDefinition> = {
  monthly: { price: 29.9, days: 30, label: "mensal" },
  quarterly: { price: 80.73, days: 90, label: "trimestral" },
  annual: { price: 287.04, days: 365, label: "anual" },
};

export function isPlanId(value: unknown): value is PlanId {
  return value === "monthly" || value === "quarterly" || value === "annual";
}
