import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { clientIp, isRateLimited } from "../lib/rateLimit";
import { getAccount, getAccountById } from "../lib/accountStore";
import { requireAuth } from "../lib/auth";
import { addConsentRecord, hasAcceptedVersion, PRIVACY_POLICY_VERSION } from "../lib/consentStore";
import { deleteAccountData } from "../lib/accountDeletion";

/**
 * Endpoint "canivete suíço" de conta — junta 4 ações relacionadas num só
 * arquivo de propósito: o plano Hobby da Vercel limita a 12 Serverless
 * Functions por deployment, e este projeto já estava no limite. Roteado por
 * `action` no body; sem `action` mantém o comportamento histórico (usado só
 * pelo fluxo "Esqueci minha senha").
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { action } = (req.body ?? {}) as { action?: string };

  switch (action) {
    case "check-consent":
      return handleCheckConsent(req, res);
    case "accept-consent":
      return handleAcceptConsent(req, res);
    case "delete":
      return handleDeleteAccount(req, res);
    default:
      return handleCheckProvider(req, res);
  }
}

/**
 * Usado só pelo fluxo "Esqueci minha senha" para saber se vale a pena
 * mandar o código de recuperação (contas "google" não têm senha local pra
 * redefinir). Não diferencia "não existe" de "é conta Google" na resposta.
 */
async function handleCheckProvider(req: VercelRequest, res: VercelResponse) {
  const { email } = (req.body ?? {}) as { email?: string };
  if (typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }

  if (await isRateLimited(res, { name: "provider-ip", id: clientIp(req), limit: 20, windowSeconds: 15 * 60 })) return;

  try {
    const account = await getAccount(email);
    res.status(200).json({ canReset: account?.provider === "password" });
  } catch (error) {
    sendServerError(res, error, "Não foi possível verificar a conta agora.");
  }
}

/**
 * Gate de aceite retroativo (contas antigas de senha e toda conta Google,
 * já que só register.ts grava consentimento no momento do cadastro).
 */
async function handleCheckConsent(req: VercelRequest, res: VercelResponse) {
  const { accountId: claimed } = (req.body ?? {}) as { accountId?: string };
  const accountId = requireAuth(req, res, claimed ?? null);
  if (!accountId) return;

  try {
    const accepted = await hasAcceptedVersion(accountId, PRIVACY_POLICY_VERSION);
    res.status(200).json({ accepted, version: PRIVACY_POLICY_VERSION });
  } catch (error) {
    sendServerError(res, error, "Não foi possível verificar o consentimento agora.");
  }
}

/** Registra o aceite da política — tela obrigatória de aceite (AcceptPolicyScreen). */
async function handleAcceptConsent(req: VercelRequest, res: VercelResponse) {
  const { accountId: claimed, version } = (req.body ?? {}) as { accountId?: string; version?: string };
  const accountId = requireAuth(req, res, claimed ?? null);
  if (!accountId) return;

  if (typeof version !== "string" || version.length === 0) {
    res.status(400).json({ error: "Versão da política ausente." });
    return;
  }

  try {
    // Mesmo motivo do register.ts: a versão GRAVADA é sempre a constante do
    // servidor, nunca o valor enviado pelo cliente — só exige que ele mande
    // algo não-vazio (sinal de que passou pela tela de aceite). Um bundle
    // desatualizado que mandasse uma versão errada aqui também cairia no
    // mesmo loop de "aceitar de novo" que o register.ts tinha.
    await addConsentRecord(accountId, {
      accountId,
      version: PRIVACY_POLICY_VERSION,
      acceptedAt: new Date().toISOString(),
      source: "retroactive",
    });
    res.status(200).json({ success: true });
  } catch (error) {
    sendServerError(res, error, "Não foi possível registrar o aceite agora.");
  }
}

/**
 * Exclusão de conta e dados a pedido do usuário (LGPD / requisito de conta
 * da Google Play). Irreversível: apaga tickets, reservas, assinatura,
 * notificações, logs de consentimento e a própria conta.
 */
async function handleDeleteAccount(req: VercelRequest, res: VercelResponse) {
  const { accountId: claimed } = (req.body ?? {}) as { accountId?: string };
  const accountId = requireAuth(req, res, claimed ?? null);
  if (!accountId) return;

  try {
    const account = await getAccountById(accountId);
    if (!account) {
      res.status(404).json({ error: "Conta não encontrada." });
      return;
    }

    await deleteAccountData(accountId, account.email);
    res.status(200).json({ success: true });
  } catch (error) {
    sendServerError(res, error, "Não foi possível excluir a conta agora.");
  }
}
