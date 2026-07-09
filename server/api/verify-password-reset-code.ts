import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getRedis } from "../lib/redis";
import { applyCors } from "../lib/cors";

/**
 * Confere o código de uso único gerado por request-password-reset.ts. Só
 * confirma posse do e-mail — a troca de senha em si acontece depois, via
 * /api/reset-password (ver AuthApiDataSource.resetPassword).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { email, code } = (req.body ?? {}) as { email?: string; code?: string };
  if (typeof email !== "string" || typeof code !== "string" || code.trim().length === 0) {
    res.status(400).json({ error: "Parâmetros 'email' e 'code' são obrigatórios." });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const key = `pwreset:${normalizedEmail}`;

  try {
    // O cliente REST da Upstash desserializa valores que "parecem número"
    // de volta para number (não string) — por isso o String(stored) aqui,
    // senão um código como "482913" nunca bateria com a string recebida.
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
