import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { sendServerError, EMAIL_MAX_LENGTH, PASSWORD_MAX_LENGTH } from "../lib/errors";
import { clientIp, isRateLimited } from "../lib/rateLimit";
import { getAccount, saveAccount } from "../lib/accountStore";
import { verifyPassword } from "../lib/passwordHash";
import { createSessionToken } from "../lib/sessionToken";

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 5 * 60 * 1000;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
  if (typeof email !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Parâmetros 'email' e 'password' são obrigatórios." });
    return;
  }

  if (email.length > EMAIL_MAX_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    res.status(400).json({ error: "E-mail ou senha inválidos." });
    return;
  }
  // Barra quem testa muitas senhas/e-mails do mesmo lugar; folgado para vários
  // aparelhos do pátio na mesma internet.
  if (await isRateLimited(res, { name: "login-ip", id: clientIp(req), limit: 30, windowSeconds: 15 * 60 })) return;

  const normalizedEmail = email.trim().toLowerCase();
  // Mesma mensagem para conta inexistente e senha errada, para não revelar
  // por enumeração se um e-mail está cadastrado.
  const rejectInvalidCredentials = () => res.status(401).json({ error: "E-mail ou senha incorretos." });

  try {
    const account = await getAccount(normalizedEmail);
    if (!account) {
      rejectInvalidCredentials();
      return;
    }

    if (account.provider === "google") {
      res.status(400).json({ error: 'Esta conta usa login com Google. Toque em "Continuar com o Google".' });
      return;
    }

    if (account.lockedUntil && new Date(account.lockedUntil).getTime() > Date.now()) {
      const minutesLeft = Math.ceil((new Date(account.lockedUntil).getTime() - Date.now()) / 60_000);
      res.status(429).json({ error: `Muitas tentativas incorretas. Tente novamente em ${minutesLeft} minuto(s).` });
      return;
    }

    const valid = await verifyPassword(password, account.salt, account.passwordHash);
    if (!valid) {
      account.failedAttempts += 1;
      if (account.failedAttempts >= LOGIN_MAX_ATTEMPTS) {
        account.lockedUntil = new Date(Date.now() + LOGIN_LOCKOUT_MS).toISOString();
        account.failedAttempts = 0;
      }
      await saveAccount(account);
      rejectInvalidCredentials();
      return;
    }

    account.failedAttempts = 0;
    account.lockedUntil = null;
    await saveAccount(account);
    res.status(200).json({
      id: account.id,
      email: account.email,
      createdAt: account.createdAt,
      token: createSessionToken(account.id),
    });
  } catch (error) {
    sendServerError(res, error, "Não foi possível entrar agora.");
  }
}
