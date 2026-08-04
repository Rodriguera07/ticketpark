import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomUUID } from "crypto";
import { applyCors } from "../lib/cors";
import { createAccountIfAbsent } from "../lib/accountStore";
import { generateSalt, hashPassword } from "../lib/passwordHash";
import { createSessionToken } from "../lib/sessionToken";
import { addConsentRecord } from "../lib/consentStore";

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
  if (typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    res.status(400).json({ error: `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.` });
    return;
  }
  if (typeof acceptedPrivacyPolicyVersion !== "string" || acceptedPrivacyPolicyVersion.length === 0) {
    res.status(400).json({ error: "É necessário aceitar a Política de Privacidade para criar a conta." });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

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
    res.status(500).json({ error: error instanceof Error ? error.message : "Não foi possível criar a conta agora." });
  }
}
