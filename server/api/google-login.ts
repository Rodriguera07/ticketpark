import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomUUID } from "crypto";
import { applyCors } from "../lib/cors";
import { getAccount, createAccountIfAbsent } from "../lib/accountStore";
import { createSessionToken } from "../lib/sessionToken";

const CONFLICT_MESSAGE = "Já existe uma conta com este e-mail cadastrada por senha. Entre com e-mail e senha.";

/**
 * Sem verificação de assinatura do id_token aqui (o app já decodifica o
 * token do Google no cliente e manda só o e-mail) — mesmo nível de
 * confiança que o restante do fluxo local, só que agora com a conta
 * centralizada para valer a unicidade de e-mail entre dispositivos.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { email } = (req.body ?? {}) as { email?: string };
  if (typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existing = await getAccount(normalizedEmail);
    if (existing) {
      if (existing.provider !== "google") {
        res.status(409).json({ error: CONFLICT_MESSAGE });
        return;
      }
      res.status(200).json({
        id: existing.id,
        email: existing.email,
        createdAt: existing.createdAt,
        token: createSessionToken(existing.id),
      });
      return;
    }

    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const created = await createAccountIfAbsent({
      id,
      email: normalizedEmail,
      salt: "",
      passwordHash: "",
      provider: "google",
      failedAttempts: 0,
      lockedUntil: null,
      createdAt,
    });

    if (!created) {
      // Corrida rara: outra requisição criou a conta entre o get e o set.
      const account = await getAccount(normalizedEmail);
      if (!account || account.provider !== "google") {
        res.status(409).json({ error: CONFLICT_MESSAGE });
        return;
      }
      res.status(200).json({
        id: account.id,
        email: account.email,
        createdAt: account.createdAt,
        token: createSessionToken(account.id),
      });
      return;
    }

    res.status(200).json({ id, email: normalizedEmail, createdAt, token: createSessionToken(id) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Não foi possível continuar com o Google agora." });
  }
}
