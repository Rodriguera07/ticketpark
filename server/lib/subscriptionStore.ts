import { getRedis } from "./redis";

export type PlanId = "monthly" | null;

export interface SubscriptionRecord {
  isActive: boolean;
  planId: PlanId;
  activatedAt: string | null;
  expiresAt: string | null;
}

const EMPTY_SUBSCRIPTION: SubscriptionRecord = {
  isActive: false,
  planId: null,
  activatedAt: null,
  expiresAt: null,
};

function keyFor(accountId: string): string {
  return `ticketpark:subscription:${accountId}`;
}

export async function getSubscriptionRecord(accountId: string): Promise<SubscriptionRecord> {
  const stored = await getRedis().get<SubscriptionRecord>(keyFor(accountId));
  if (!stored) {
    return EMPTY_SUBSCRIPTION;
  }

  // Reavalia isActive na leitura, para não depender de um job periódico
  // expirando registros.
  const stillValid = stored.expiresAt === null || new Date(stored.expiresAt).getTime() > Date.now();
  return { ...stored, isActive: stored.isActive && stillValid };
}

export async function activateMonthlySubscription(accountId: string): Promise<SubscriptionRecord> {
  const now = new Date();
  const expiresAt = new Date(now);
  expiresAt.setDate(expiresAt.getDate() + 30);

  const record: SubscriptionRecord = {
    isActive: true,
    planId: "monthly",
    activatedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  await getRedis().set(keyFor(accountId), record);
  return record;
}
