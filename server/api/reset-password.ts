import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { getAccount, saveAccount } from "../lib/accountStore";
import { generateSalt, hashPassword } from "../lib/passwordHash";

const PASSWORD_MIN_LENGTH = 8;

/**
 * Só é chamado pelo app depois que /api/verify-password-reset-code já
 * confirmou a posse do e-mail (código de uso único, apagado na verificação)
 * — este endpoint não recebe/checa o código de novo.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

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
