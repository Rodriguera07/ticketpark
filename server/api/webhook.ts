import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sendServerError } from "../lib/errors";
import { derivePaymentStatus, getPaymentById } from "../lib/mercadopago";
import { activateSubscription, claimPayment } from "../lib/subscriptionStore";
import { notifyPaymentConfirmed } from "../lib/paymentNotifications";
import { PLAN_TABLE } from "../lib/plans";

/**
 * Mercado Pago manda o ID da cobrança de duas formas: no corpo
 * ({ type: "payment", data: { id } }, formato "webhooks v2") ou por query
 * string (?type=payment&data.id=..., formato IPN legado) — aceita as duas.
 *
 * Sem verificação de assinatura aqui (essa notification_url é passada
 * direto na criação do pagamento, não pelo webhook cadastrado no painel,
 * que é o único jeito de ganhar o segredo HMAC do x-signature) — a
 * segurança real é a mesma regra de activate-subscription: nunca confia no
 * ID recebido, sempre rebusca a cobrança fresca no Mercado Pago por ID e só
 * ativa se ela realmente pertencer à conta e o valor bater com o plano.
 *
 * Isso não impede alguém sem autenticação de chamar esta rota reenviando um
 * ID de pagamento aprovado antigo — mas claimPayment garante que cada
 * paymentId só ativa a assinatura uma única vez, então o reenvio vira um
 * no-op em vez de esticar a assinatura da vítima para sempre.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST" && req.method !== "GET") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const body = (req.body ?? {}) as { type?: string; data?: { id?: string } };
  const query = req.query as { type?: string; topic?: string; "data.id"?: string; id?: string };

  const notificationType = body.type ?? query.type ?? query.topic;
  const paymentId = body.data?.id ?? query["data.id"] ?? query.id;

  if (notificationType !== "payment" || typeof paymentId !== "string" || paymentId.length === 0) {
    res.status(200).json({ received: true, ignored: true });
    return;
  }

  try {
    const freshPayment = await getPaymentById(paymentId);
    const accountId = freshPayment.externalReference;
    // Cobranças criadas antes do campo de metadata existir não trazem
    // plano — trata como mensal (era o único plano que existia até então)
    // em vez de ignorar um pagamento já aprovado do usuário.
    const planId = freshPayment.planId ?? "monthly";

    if (
      typeof accountId === "string" &&
      accountId.length > 0 &&
      derivePaymentStatus(freshPayment) === "approved" &&
      freshPayment.value >= PLAN_TABLE[planId].price &&
      (await claimPayment(paymentId))
    ) {
      const subscription = await activateSubscription(accountId, planId);
      await notifyPaymentConfirmed(accountId, subscription);
    }

    res.status(200).json({ received: true });
  } catch (error) {
    sendServerError(res, error, "Erro inesperado ao processar o webhook.");
  }
}
