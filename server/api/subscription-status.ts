import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSubscriptionRecord } from "../lib/subscriptionStore";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { requireAuth } from "../lib/auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "GET") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const claimed = req.query.accountId;
  const accountId = requireAuth(req, res, typeof claimed === "string" ? claimed : null);
  if (!accountId) return;

  try {
    const subscription = await getSubscriptionRecord(accountId);
    res.status(200).json({ subscription, checkedAt: new Date().toISOString() });
  } catch (error) {
    sendServerError(res, error, "Erro inesperado ao consultar a assinatura");
  }
}
