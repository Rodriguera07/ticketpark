import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifySessionToken } from "./sessionToken";

/**
 * Exige um `Authorization: Bearer <token>` válido e retorna o accountId
 * verificado a partir DELE (nunca de um accountId solto que o cliente
 * mandou) — se o request também mandar um accountId (query/body, mantido
 * por compatibilidade com o formato antigo dos endpoints), ele precisa bater
 * com o da sessão, senão é bloqueado. Escreve 401/403 e retorna null se a
 * chamada não deve prosseguir; quem chamar deve `return` imediatamente nesse caso.
 */
export function requireAuth(req: VercelRequest, res: VercelResponse, claimedAccountId?: string | null): string | null {
  const header = req.headers.authorization;
  const token = typeof header === "string" && header.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;

  if (!token) {
    res.status(401).json({ error: "Sessão ausente ou expirada. Faça login novamente." });
    return null;
  }

  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: "Sessão inválida ou expirada. Faça login novamente." });
    return null;
  }

  if (claimedAccountId && claimedAccountId !== verified.accountId) {
    res.status(403).json({ error: "Esta sessão não tem acesso a essa conta." });
    return null;
  }

  return verified.accountId;
}
