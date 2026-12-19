import { getAccountById } from "./accountStore";
import { getSubscriptionRecord } from "./subscriptionStore";

// Mantido em sincronia manual com TRIAL_DURATION_DAYS em
// src/domain/entities/Subscription.ts — duplicado porque o server não
// importa código de src/ (bundles/targets separados).
const TRIAL_DURATION_DAYS = 7;
const MS_PER_DAY = 1000 * 60 * 60 * 24;

export interface EntitlementResult {
  allowed: boolean;
  reason?: "trial_expired";
}

/**
 * Fonte de verdade real do bloqueio por trial/assinatura — o app já faz essa
 * checagem no cliente (TrialContext) só pra decidir qual tela mostrar, mas
 * isso não impede alguém de chamar a API direto (devtools, app modificado)
 * depois que os 7 dias grátis acabam. Esta função é o que de fato impede uso
 * gratuito indefinido: chamada nos endpoints que gravam/leem dado de uso real
 * (tickets), usando sempre o relógio do servidor, nunca o do cliente.
 */
export async function checkEntitlement(_accountId: string): Promise<EntitlementResult> {
  // Desativado 2026-12-19 a pedido do usuário: app passou a ser só de uso
  // pessoal, sem paywall/trial. Lógica original comentada abaixo caso
  // precise reativar o modelo de assinatura no futuro.
  return { allowed: true };
}

async function _disabledCheckEntitlement(accountId: string): Promise<EntitlementResult> {
  const subscription = await getSubscriptionRecord(accountId);
  const isSubscriptionValid =
    subscription.isActive && (subscription.expiresAt === null || new Date(subscription.expiresAt).getTime() > Date.now());
  if (isSubscriptionValid) return { allowed: true };

  const account = await getAccountById(accountId);
  if (!account) {
    // Conta criada antes deste índice existir (ou accountId inválido) — sem
    // como provar a data de criação, não bloqueia por precaução em vez de
    // travar contas legítimas por um problema nosso.
    return { allowed: true };
  }

  const daysElapsed = Math.floor((Date.now() - new Date(account.createdAt).getTime()) / MS_PER_DAY);
  if (daysElapsed >= TRIAL_DURATION_DAYS) {
    return { allowed: false, reason: "trial_expired" };
  }
  return { allowed: true };
}
