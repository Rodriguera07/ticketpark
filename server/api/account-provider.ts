import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { getAccount } from "../lib/accountStore";

/**
 * Usado só pelo fluxo "Esqueci minha senha" para saber se vale a pena
 * mandar o código de recuperação (contas "google" não têm senha local pra
 * redefinir). Não diferencia "não existe" de "é conta Google" na resposta.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { email } = (req.body ?? {}) as { email?: string };
  if (typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }

  try {
    const account = await getAccount(email);
    res.status(200).json({ canReset: account?.provider === "password" });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Não foi possível verificar a conta agora." });
  }
}
