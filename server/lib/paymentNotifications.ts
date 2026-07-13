import { SubscriptionRecord } from "./subscriptionStore";
import { addNotificationIfAbsent } from "./notificationStore";

/**
 * Chamado nos dois caminhos que confirmam pagamento (polling do cliente em
 * activate-subscription.ts e o push do Mercado Pago em webhook.ts) — id
 * único por ciclo de assinatura (baseado em activatedAt) evita duplicar o
 * aviso se os dois caminhos confirmarem o mesmo pagamento.
 */
export async function notifyPaymentConfirmed(accountId: string, subscription: SubscriptionRecord): Promise<void> {
  const expiresLabel = subscription.expiresAt
    ? new Date(subscription.expiresAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
    : null;

  await addNotificationIfAbsent(accountId, {
    id: `payment-confirmed-${accountId}-${subscription.activatedAt}`,
    type: "payment_confirmed",
    title: "Pagamento confirmado",
    message: expiresLabel
      ? `Sua assinatura está ativa até ${expiresLabel}.`
      : "Sua assinatura foi ativada com sucesso.",
    createdAt: new Date().toISOString(),
    read: false,
  });
}
