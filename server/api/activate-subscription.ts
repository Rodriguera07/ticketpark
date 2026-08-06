import type { VercelRequest, VercelResponse } from "@vercel/node";
import { MONTHLY_PLAN_VALUE, derivePaymentStatus, getPaymentById } from "../lib/mercadopago";
import { activateMonthlySubscription, claimPayment, getSubscriptionRecord } from "../lib/subscriptionStore";
import { notifyPaymentConfirmed } from "../lib/paymentNotifications";
import { applyCors } from "../lib/cors";
import { requireAuth } from "../lib/auth";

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

    if (payment.value < MONTHLY_PLAN_VALUE) {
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

    const subscription = await activateMonthlySubscription(accountId);
    await notifyPaymentConfirmed(accountId, subscription);
    res.status(200).json({ subscription });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Erro inesperado ao ativar a assinatura." });
  }
}
