import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { sendServerError, EMAIL_MAX_LENGTH, PASSWORD_MAX_LENGTH } from "../lib/errors";
import { getAccount, saveAccount } from "../lib/accountStore";
import { verifyPassword } from "../lib/passwordHash";
import { createSessionToken } from "../lib/sessionToken";
import { clientIp, isRateLimited, lockoutDurationMs, resetRateLimit } from "../lib/rateLimit";

const LOGIN_MAX_ATTEMPTS = 5;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
  if (typeof email !== "string" || typeof password !== "string" || email.length > EMAIL_MAX_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    res.status(400).json({ error: "Parâmetros 'email' e 'password' são obrigatórios." });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Limites por IP (barra força bruta e "credential stuffing" que testa muitos
  // e-mails) e por e-mail+IP (inclui e-mails inexistentes, que o bloqueio por
  // conta não enxerga). Contam toda tentativa, certa ou errada.
  const ip = clientIp(req);
  if (await isRateLimited(res, { name: "login-ip", id: ip, limit: 20, windowSeconds: 15 * 60 })) return;
  if (await isRateLimited(res, { name: "login-email-ip", id: `${normalizedEmail}|${ip}`, limit: 8, windowSeconds: 15 * 60 })) return;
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
        account.lockedUntil = new Date(Date.now() + lockoutDurationMs(account.lockoutCount ?? 0)).toISOString();
        account.lockoutCount = (account.lockoutCount ?? 0) + 1;
        account.failedAttempts = 0;
      }
      await saveAccount(account);
      rejectInvalidCredentials();
      return;
    }

    account.failedAttempts = 0;
    account.lockedUntil = null;
    account.lockoutCount = 0;
    await saveAccount(account);
    await resetRateLimit("login-email-ip", `${normalizedEmail}|${ip}`);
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
