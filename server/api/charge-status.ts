import type { VercelRequest, VercelResponse } from "@vercel/node";
import { derivePaymentStatus, getPaymentById } from "../lib/mercadopago";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { requireAuth } from "../lib/auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "GET") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { chargeId, accountId: claimed } = req.query;
  if (typeof chargeId !== "string" || chargeId.length === 0) {
    res.status(400).json({ error: "Parâmetro 'chargeId' é obrigatório" });
    return;
  }
  const accountId = requireAuth(req, res, typeof claimed === "string" ? claimed : null);
  if (!accountId) return;

  try {
    const payment = await getPaymentById(chargeId);

    if (payment.externalReference !== accountId) {
      res.status(403).json({ error: "Esta cobrança não pertence a esta conta." });
      return;
    }

    res.status(200).json({ status: derivePaymentStatus(payment), checkedAt: new Date().toISOString() });
  } catch (error) {
    sendServerError(res, error, "Erro inesperado ao consultar a cobrança.");
  }
}
