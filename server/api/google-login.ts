import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { clientIp, isRateLimited } from "../lib/rateLimit";
import { getAccount } from "../lib/accountStore";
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

    // Cadastro novo desativado (2026-12-19, app passou a ser só de uso
    // pessoal — ver server/api/register.ts): sem conta existente pra esse
    // e-mail, não cria uma por aqui. Sem isso, "Entrar com Google" era um
    // segundo caminho que ainda abria conta pra qualquer e-mail novo, mesmo
    // com o cadastro por senha já fechado.
    res.status(403).json({ error: "Novos cadastros estão desativados." });
  } catch (error) {
    sendServerError(res, error, "Não foi possível continuar com o Google agora.");
  }
}
