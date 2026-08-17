import { getRedis } from "./redis";
import { PLAN_TABLE, PlanId } from "./plans";

export interface SubscriptionRecord {
  isActive: boolean;
  planId: PlanId | null;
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

function paymentAppliedKeyFor(paymentId: string): string {
  return `ticketpark:applied-payment:${paymentId}`;
}

// Tanto o webhook do Mercado Pago (que retry automaticamente em caso de
// timeout) quanto o polling do cliente podem confirmar o mesmo pagamento
// mais de uma vez — e sem essa trava, cada confirmação reaplicava
// activateSubscription e estendia a assinatura pelos dias do plano de novo a
// partir de "agora", permitindo esticar uma assinatura para sempre reenviando
// o mesmo ID de pagamento já aprovado. SET com NX é atômico no Redis: só a
// primeira chamada para um dado paymentId "ganha" a ativação.
export async function claimPayment(paymentId: string): Promise<boolean> {
  const result = await getRedis().set(paymentAppliedKeyFor(paymentId), Date.now(), {
    nx: true,
    ex: 60 * 60 * 24 * 400, // cobre qualquer reenvio/retry realista; não precisa durar para sempre
  });
  return result !== null;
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

export async function activateSubscription(accountId: string, planId: PlanId): Promise<SubscriptionRecord> {
  const now = new Date();

  // Renovar antes do vencimento estende a partir do vencimento atual (não de
  // "agora"), para não descartar os dias que o usuário já pagou e ainda não
  // usou.
  const current = await getSubscriptionRecord(accountId);
  const currentlyValid = current.isActive && current.expiresAt !== null && new Date(current.expiresAt).getTime() > now.getTime();
  const base = currentlyValid && current.expiresAt ? new Date(current.expiresAt) : now;

  const expiresAt = new Date(base);
  expiresAt.setDate(expiresAt.getDate() + PLAN_TABLE[planId].days);

  const record: SubscriptionRecord = {
    isActive: true,
    planId,
    activatedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  await getRedis().set(keyFor(accountId), record);
  return record;
}
