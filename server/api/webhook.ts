import type { VercelRequest, VercelResponse } from "@vercel/node";
import { MONTHLY_PLAN_VALUE, derivePaymentStatus, getPaymentById } from "../lib/asaas";
import { activateMonthlySubscription } from "../lib/subscriptionStore";

const RELEVANT_EVENTS = new Set(["PAYMENT_RECEIVED", "PAYMENT_CONFIRMED", "PAYMENT_RECEIVED_IN_CASH"]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const expectedToken = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!expectedToken) {
    res.status(500).json({ error: "Configuração do webhook ausente no servidor (ASAAS_WEBHOOK_TOKEN)." });
    return;
  }
  if (req.headers["asaas-access-token"] !== expectedToken) {
    res.status(401).json({ error: "Token do webhook inválido." });
    return;
  }

  const { event, payment } = (req.body ?? {}) as { event?: string; payment?: { id?: string } };

  // Ignora eventos que não indicam pagamento recebido (ex.: PAYMENT_OVERDUE,
  // PAYMENT_CREATED) — só reagimos ao dinheiro efetivamente entrando.
  if (typeof event !== "string" || !RELEVANT_EVENTS.has(event) || typeof payment?.id !== "string") {
    res.status(200).json({ received: true, ignored: true });
    return;
  }

  try {
    // Mesma regra do activate-subscription: nunca confia no payload do
    // webhook, sempre rebusca a cobrança na Asaas por ID antes de ativar.
    const freshPayment = await getPaymentById(payment.id);
    const accountId = freshPayment.externalReference;

    if (
      typeof accountId === "string" &&
      accountId.length > 0 &&
      derivePaymentStatus(freshPayment) === "approved" &&
      freshPayment.value >= MONTHLY_PLAN_VALUE
    ) {
      await activateMonthlySubscription(accountId);
    }

    res.status(200).json({ received: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Erro inesperado ao processar o webhook." });
  }
}
