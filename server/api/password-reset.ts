import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomInt, randomBytes, timingSafeEqual } from "crypto";
import { getRedis } from "../lib/redis";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { sendEmail } from "../lib/email";
import { getAccount, saveAccount } from "../lib/accountStore";
import { generateSalt, hashPassword } from "../lib/passwordHash";
import { clientIp, isRateLimited } from "../lib/rateLimit";

const CODE_TTL_SECONDS = 15 * 60;
const RESET_TICKET_TTL_SECONDS = 10 * 60;
const REQUEST_COOLDOWN_SECONDS = 60;
const MAX_VERIFY_ATTEMPTS = 5;
const SUPPORT_EMAIL = "suporteticketpark@outlook.com";
const PASSWORD_MIN_LENGTH = 8;

function generateCode(): string {
  return String(randomInt(100000, 1000000));
}

function normalize(email: string): string {
  return email.trim().toLowerCase();
}

function codeKeyFor(email: string): string {
  return `pwreset:${normalize(email)}`;
}

function attemptsKeyFor(email: string): string {
  return `pwreset-attempts:${normalize(email)}`;
}

function cooldownKeyFor(email: string): string {
  return `pwreset-cooldown:${normalize(email)}`;
}

// Ticket de uso único emitido só depois que "verify" confirma o código —
// "reset" exige esse ticket em vez de aceitar o e-mail sozinho, senão
// qualquer um que soubesse o e-mail da vítima trocava a senha sem nunca ter
// visto o código (falha de segurança real corrigida aqui).
function resetTicketKeyFor(email: string): string {
  return `pwreset-ticket:${normalize(email)}`;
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

  // Limite por IP em todas as etapas: evita spam de e-mails de código e chute do código de 6 dígitos.
  if (await isRateLimited(res, { name: "pwreset-ip", id: clientIp(req), limit: 15, windowSeconds: 15 * 60 })) return;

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
  const redis = getRedis();

  // "nx" faz o set falhar (retorna null) se a chave já existir — evita que
  // alguém spamme a caixa de entrada da vítima pedindo código repetidas
  // vezes em segundos (sem custar uma leitura + escrita separadas, sujeitas
  // a corrida entre elas).
  const cooldownSet = await redis.set(cooldownKeyFor(normalizedEmail), "1", {
    ex: REQUEST_COOLDOWN_SECONDS,
    nx: true,
  });
  if (!cooldownSet) {
    res.status(429).json({ error: "Aguarde um minuto antes de pedir um novo código." });
    return;
  }

  const code = generateCode();

  try {
    await redis.set(codeKeyFor(normalizedEmail), code, { ex: CODE_TTL_SECONDS });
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
// do e-mail — a troca de senha em si acontece na action "reset", que agora
// exige o resetTicket emitido aqui (não confia mais só no e-mail).
async function handleVerify(req: VercelRequest, res: VercelResponse) {
  const { email, code } = (req.body ?? {}) as { email?: string; code?: string };
  if (typeof email !== "string" || typeof code !== "string" || code.trim().length === 0) {
    res.status(400).json({ error: "Parâmetros 'email' e 'code' são obrigatórios." });
    return;
  }

  const redis = getRedis();
  const attemptsKey = attemptsKeyFor(email);

  try {
    const attempts = (await redis.incr(attemptsKey)) ?? 1;
    if (attempts === 1) {
      await redis.expire(attemptsKey, CODE_TTL_SECONDS);
    }
    if (attempts > MAX_VERIFY_ATTEMPTS) {
      res.status(429).json({ error: "Muitas tentativas. Peça um novo código." });
      return;
    }

    const key = codeKeyFor(email);
    // O cliente REST da Upstash desserializa valores que "parecem número" de
    // volta para number (não string) — por isso o String(stored) aqui, senão
    // um código como "482913" nunca bateria com a string recebida.
    const stored = await redis.get<string | number>(key);
    const verified = stored != null && String(stored) === code.trim();
    if (!verified) {
      res.status(200).json({ verified: false });
      return;
    }

    await redis.del(key);
    await redis.del(attemptsKey);

    const resetTicket = randomBytes(32).toString("hex");
    await redis.set(resetTicketKeyFor(email), resetTicket, { ex: RESET_TICKET_TTL_SECONDS });

    res.status(200).json({ verified: true, resetTicket });
  } catch (error) {
    sendServerError(res, error, "Erro ao verificar o código.");
  }
}

// Só é chamado pelo app depois que a action "verify" já confirmou a posse do
// e-mail — exige o resetTicket de uso único emitido naquele momento, senão
// qualquer requisição com só o e-mail trocaria a senha de qualquer conta.
async function handleReset(req: VercelRequest, res: VercelResponse) {
  const { email, newPassword, resetTicket } = (req.body ?? {}) as {
    email?: string;
    newPassword?: string;
    resetTicket?: string;
  };
  if (typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }
  if (typeof newPassword !== "string" || newPassword.length < PASSWORD_MIN_LENGTH || newPassword.length > 128) {
    res.status(400).json({ error: `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.` });
    return;
  }
  if (typeof resetTicket !== "string" || resetTicket.length === 0) {
    res.status(403).json({ error: "Verificação expirada. Peça um novo código." });
    return;
  }

  try {
    const redis = getRedis();
    const ticketKey = resetTicketKeyFor(email);
    const storedTicket = await redis.get<string>(ticketKey);

    const provided = Buffer.from(resetTicket);
    const expected = Buffer.from(storedTicket ?? "");
    const ticketValid =
      storedTicket != null && provided.length === expected.length && timingSafeEqual(new Uint8Array(provided), new Uint8Array(expected));

    if (!ticketValid) {
      res.status(403).json({ error: "Verificação expirada. Peça um novo código." });
      return;
    }
    await redis.del(ticketKey);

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
    sendServerError(res, error, "Não foi possível redefinir a senha agora.");
  }
}
