import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomUUID } from "crypto";
import { applyCors } from "../lib/cors";
import { sendServerError, EMAIL_MAX_LENGTH, PASSWORD_MAX_LENGTH } from "../lib/errors";
import { createAccountIfAbsent } from "../lib/accountStore";
import { generateSalt, hashPassword } from "../lib/passwordHash";
import { createSessionToken } from "../lib/sessionToken";
import { addConsentRecord } from "../lib/consentStore";
import { clientIp, isRateLimited } from "../lib/rateLimit";

const PASSWORD_MIN_LENGTH = 8;

/**
 * Cadastro de conta centralizado no backend — antes cada dispositivo/
 * navegador guardava suas próprias contas no AsyncStorage local, então o
 * mesmo e-mail podia ser cadastrado várias vezes (uma por aparelho). Agora
 * a unicidade do e-mail é garantida globalmente via SET...NX no Redis.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { email, password, acceptedPrivacyPolicyVersion } = (req.body ?? {}) as {
    email?: string;
    password?: string;
    acceptedPrivacyPolicyVersion?: string;
  };
  if (typeof email !== "string" || !email.includes("@") || email.length > EMAIL_MAX_LENGTH) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    res.status(400).json({ error: `A senha deve ter entre ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caracteres.` });
    return;
  }
  if (typeof acceptedPrivacyPolicyVersion !== "string" || acceptedPrivacyPolicyVersion.length === 0) {
    res.status(400).json({ error: "É necessário aceitar a Política de Privacidade para criar a conta." });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Barra criação em massa de contas (spam/abuso do período grátis).
  if (await isRateLimited(res, { name: "register-ip", id: clientIp(req), limit: 5, windowSeconds: 60 * 60 })) return;

  try {
    const salt = await generateSalt();
    const passwordHash = await hashPassword(password, salt);
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const created = await createAccountIfAbsent({
      id,
      email: normalizedEmail,
      salt,
      passwordHash,
      provider: "password",
      failedAttempts: 0,
      lockedUntil: null,
      createdAt,
    });

    if (!created) {
      res.status(409).json({ error: "Já existe uma conta cadastrada com este e-mail." });
      return;
    }

    await addConsentRecord(id, {
      accountId: id,
      version: acceptedPrivacyPolicyVersion,
      acceptedAt: createdAt,
      source: "register",
    });

    res.status(200).json({ id, email: normalizedEmail, createdAt, token: createSessionToken(id) });
  } catch (error) {
    sendServerError(res, error, "Não foi possível criar a conta agora.");
  }
}
