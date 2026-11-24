import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomUUID } from "crypto";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { clientIp, isRateLimited } from "../lib/rateLimit";
import { getAccount, createAccountIfAbsent } from "../lib/accountStore";
import { createSessionToken } from "../lib/sessionToken";
import { verifyGoogleIdToken } from "../lib/googleAuth";

const CONFLICT_MESSAGE = "Já existe uma conta com este e-mail cadastrada por senha. Entre com e-mail e senha.";

/**
 * Recebe o id_token bruto do Google (não o e-mail decodificado no cliente,
 * que não prova nada sozinho) e confere assinatura/emissor/audiência via
 * verifyGoogleIdToken antes de confiar no e-mail — sem isso, qualquer POST
 * com um e-mail arbitrário logava ou criava a conta daquele e-mail.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { idToken } = (req.body ?? {}) as { idToken?: string };
  if (typeof idToken !== "string" || idToken.length === 0) {
    res.status(400).json({ error: "Token do Google ausente." });
    return;
  }

  if (await isRateLimited(res, { name: "google-ip", id: clientIp(req), limit: 30, windowSeconds: 15 * 60 })) return;

  const verified = await verifyGoogleIdToken(idToken);
  if (!verified) {
    res.status(401).json({ error: "Não foi possível confirmar sua conta Google. Tente novamente." });
    return;
  }

  const normalizedEmail = verified.email;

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
    sendServerError(res, error, "Não foi possível continuar com o Google agora.");
  }
}
