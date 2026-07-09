import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getRedis } from "../lib/redis";
import { applyCors } from "../lib/cors";
import { sendEmail } from "../lib/email";
import { getAccount, saveAccount } from "../lib/accountStore";
import { generateSalt, hashPassword } from "../lib/passwordHash";

const CODE_TTL_SECONDS = 15 * 60;
const SUPPORT_EMAIL = "suporteticketpark@outlook.com";
const PASSWORD_MIN_LENGTH = 8;

function generateCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function codeKeyFor(email: string): string {
  return `pwreset:${email.trim().toLowerCase()}`;
}

/**
 * As três etapas do fluxo "esqueci minha senha" (pedir código, conferir
 * código, trocar a senha) moraram em três arquivos até o limite de 12
 * funções serverless do plano Hobby da Vercel ser atingido — juntadas aqui
 * num só endpoint, roteado pelo campo "action" do corpo (ver
 * PasswordResetApiClient e AuthApiDataSource.resetPassword no cliente).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { action } = (req.body ?? {}) as { action?: string };

  if (action === "request") {
    await handleRequest(req, res);
    return;
  }
  if (action === "verify") {
    await handleVerify(req, res);
    return;
  }
  if (action === "reset") {
    await handleReset(req, res);
    return;
  }

  res.status(400).json({ error: "Parâmetro 'action' inválido." });
}

// Só envia o código por e-mail — não confere aqui se a conta existe ou tem
// senha própria; quem decide se vale a pena chamar isto é o app, checando
// antes via /api/account-provider (ver AuthApiDataSource).
async function handleRequest(req: VercelRequest, res: VercelResponse) {
  const { email } = (req.body ?? {}) as { email?: string };
  if (typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }

  if (!process.env.RESEND_API_KEY) {
    res.status(503).json({ error: "not_configured" });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const code = generateCode();

  try {
    await getRedis().set(codeKeyFor(normalizedEmail), code, { ex: CODE_TTL_SECONDS });
    await sendEmail({
      to: normalizedEmail,
      subject: "Código de recuperação de senha — TicketPark",
      replyTo: SUPPORT_EMAIL,
      html: `<p>Seu código de recuperação de senha do TicketPark é:</p><h2 style="letter-spacing:4px">${code}</h2><p>Válido por 15 minutos. Se você não solicitou, pode ignorar este e-mail.</p><p>Dúvidas? Fale com a gente em ${SUPPORT_EMAIL}.</p>`,
    });
    res.status(200).json({ success: true });
  } catch (error) {
    // Não expõe o erro bruto do Resend (ex: restrição de domínio de
    // sandbox) pro usuário final — só loga pro Vercel e devolve uma
    // mensagem genérica.
    console.error("[password-reset] falha ao enviar e-mail:", error);
    res.status(500).json({ error: "Não foi possível enviar o código agora. Tente novamente mais tarde." });
  }
}

// Confere o código de uso único gerado por handleRequest. Só confirma posse
// do e-mail — a troca de senha em si acontece na action "reset".
async function handleVerify(req: VercelRequest, res: VercelResponse) {
  const { email, code } = (req.body ?? {}) as { email?: string; code?: string };
  if (typeof email !== "string" || typeof code !== "string" || code.trim().length === 0) {
    res.status(400).json({ error: "Parâmetros 'email' e 'code' são obrigatórios." });
    return;
  }

  const key = codeKeyFor(email);

  try {
    // O cliente REST da Upstash desserializa valores que "parecem número" de
    // volta para number (não string) — por isso o String(stored) aqui, senão
    // um código como "482913" nunca bateria com a string recebida.
    const stored = await getRedis().get<string | number>(key);
    const verified = stored != null && String(stored) === code.trim();
    if (verified) {
      await getRedis().del(key);
    }
    res.status(200).json({ verified });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Erro ao verificar o código." });
  }
}

// Só é chamado pelo app depois que a action "verify" já confirmou a posse do
// e-mail (código de uso único, apagado na verificação) — não recebe/checa o
// código de novo.
async function handleReset(req: VercelRequest, res: VercelResponse) {
  const { email, newPassword } = (req.body ?? {}) as { email?: string; newPassword?: string };
  if (typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }
  if (typeof newPassword !== "string" || newPassword.length < PASSWORD_MIN_LENGTH) {
    res.status(400).json({ error: `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.` });
    return;
  }

  try {
    const account = await getAccount(email);
    if (!account || account.provider !== "password") {
      res.status(404).json({ error: "Conta não encontrada." });
      return;
    }

    const salt = await generateSalt();
    account.salt = salt;
    account.passwordHash = await hashPassword(newPassword, salt);
    account.failedAttempts = 0;
    account.lockedUntil = null;
    await saveAccount(account);

    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Não foi possível redefinir a senha agora." });
  }
}
