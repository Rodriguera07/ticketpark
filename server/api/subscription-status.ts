import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSubscriptionRecord } from "../lib/subscriptionStore";
import { applyCors } from "../lib/cors";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "GET") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { accountId } = req.query;
  if (typeof accountId !== "string" || accountId.length === 0) {
    res.status(400).json({ error: "Parâmetro 'accountId' é obrigatório" });
    return;
  }

  try {
    const subscription = await getSubscriptionRecord(accountId);
    res.status(200).json({ subscription, checkedAt: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Erro inesperado ao consultar a assinatura" });
  }
}
