import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { requireAuth } from "../lib/auth";
import { checkEntitlement } from "../lib/entitlement";
import { getTickets, saveTickets } from "../lib/ticketStore";

const BLOCKED_MESSAGE = "Período gratuito encerrado. Assine para continuar usando o Go Ticket Park.";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method === "GET") {
    const claimed = req.query.accountId;
    const accountId = requireAuth(req, res, typeof claimed === "string" ? claimed : null);
    if (!accountId) return;

    const entitlement = await checkEntitlement(accountId);
    if (!entitlement.allowed) {
      res.status(402).json({ error: BLOCKED_MESSAGE, reason: entitlement.reason });
      return;
    }

    try {
      const tickets = await getTickets(accountId);
      res.status(200).json({ tickets });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : "Erro inesperado ao consultar os veículos" });
    }
    return;
  }

  if (req.method === "POST") {
    const { accountId: claimed, tickets } = (req.body ?? {}) as { accountId?: string; tickets?: unknown[] };
    if (!Array.isArray(tickets)) {
      res.status(400).json({ error: "Parâmetro 'tickets' é obrigatório" });
      return;
    }
    const accountId = requireAuth(req, res, claimed ?? null);
    if (!accountId) return;

    const entitlement = await checkEntitlement(accountId);
    if (!entitlement.allowed) {
      res.status(402).json({ error: BLOCKED_MESSAGE, reason: entitlement.reason });
      return;
    }

    try {
      await saveTickets(accountId, tickets);
      res.status(200).json({ tickets });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : "Erro inesperado ao salvar os veículos" });
    }
    return;
  }

  res.status(405).json({ error: "Método não permitido" });
}
