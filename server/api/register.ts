import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomUUID } from "crypto";
import { applyCors } from "../lib/cors";
import { createAccountIfAbsent } from "../lib/accountStore";
import { generateSalt, hashPassword } from "../lib/passwordHash";
import { createSessionToken } from "../lib/sessionToken";
import { addConsentRecord, PRIVACY_POLICY_VERSION } from "../lib/consentStore";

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

  // Desativado 2026-12-19 a pedido do usuário: app passou a ser só de uso
  // pessoal, não aceita mais cadastros novos. Lógica original movida para
  // _disabledHandler abaixo caso precise reabrir o cadastro público.
  res.status(403).json({ error: "Novos cadastros estão desativados." });
}

async function _disabledHandler(req: VercelRequest, res: VercelResponse) {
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

    // Ignora o valor de acceptedPrivacyPolicyVersion vindo do cliente pro
    // campo `version` do registro — só exige que ele mande algo não-vazio
    // (sinal mínimo de que passou pela tela de aceite), mas a versão GRAVADA
    // é sempre a constante do servidor. Sem isso, um bundle desatualizado
    // (cache de CDN, build antigo) registrava a conta com uma versão errada
    // e `hasAcceptedVersion` nunca batia depois — o usuário recém-cadastrado
    // caía de volta na tela de aceite num loop.
    await addConsentRecord(id, {
      accountId: id,
      version: PRIVACY_POLICY_VERSION,
      acceptedAt: createdAt,
      source: "register",
    });

    res.status(200).json({ id, email: normalizedEmail, createdAt, token: createSessionToken(id) });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Não foi possível criar a conta agora." });
  }
}
