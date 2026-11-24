import type { VercelRequest, VercelResponse } from "@vercel/node";
import { derivePaymentStatus, getPaymentById } from "../lib/mercadopago";
import { activateSubscription, claimPayment, getSubscriptionRecord } from "../lib/subscriptionStore";
import { notifyPaymentConfirmed } from "../lib/paymentNotifications";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { requireAuth } from "../lib/auth";
import { PLAN_TABLE } from "../lib/plans";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { accountId: claimed, chargeId } = (req.body ?? {}) as { accountId?: string; chargeId?: string };
  const accountId = requireAuth(req, res, claimed ?? null);
  if (!accountId) return;

  if (typeof chargeId !== "string" || chargeId.length === 0) {
    res.status(400).json({ error: "Parâmetro 'chargeId' é obrigatório" });
    return;
  }

  try {
    // Nunca confia na palavra do app: busca a cobrança dedicada direto no
    // Mercado Pago por ID (não uma heurística) e confere que ela pertence
    // realmente a esta conta e que o valor pago bate com o plano, antes de
    // persistir a assinatura como ativa.
    const payment = await getPaymentById(chargeId);

    if (payment.externalReference !== accountId) {
      res.status(403).json({ error: "Esta cobrança não pertence a esta conta." });
      return;
    }

    if (derivePaymentStatus(payment) !== "approved") {
      res.status(402).json({ error: "Pagamento ainda não confirmado." });
      return;
    }

    // Cobranças criadas antes do campo de metadata existir não trazem
    // plano — trata como mensal (era o único plano que existia até então)
    // em vez de rejeitar um pagamento já aprovado do usuário.
    const planId = payment.planId ?? "monthly";

    if (payment.value < PLAN_TABLE[planId].price) {
      res.status(402).json({ error: "Valor pago não corresponde ao plano." });
      return;
    }

    // Se o webhook do Mercado Pago já processou esta mesma cobrança
    // (corrida entre o push deles e este polling), claimPayment perde a
    // corrida e retorna false — não é erro, a assinatura já está ativa,
    // então só devolve o estado atual em vez de reativar (o que estenderia
    // o vencimento de novo indevidamente).
    if (!(await claimPayment(chargeId))) {
      const subscription = await getSubscriptionRecord(accountId);
      res.status(200).json({ subscription });
      return;
    }

    const subscription = await activateSubscription(accountId, planId);
    await notifyPaymentConfirmed(accountId, subscription);
    res.status(200).json({ subscription });
  } catch (error) {
    sendServerError(res, error, "Erro inesperado ao ativar a assinatura.");
  }
}
