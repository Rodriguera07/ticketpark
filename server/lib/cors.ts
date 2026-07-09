import type { VercelRequest, VercelResponse } from "@vercel/node";

/**
 * Estes endpoints não usam cookies/sessão (autorização é por accountId no
 * corpo/query, validado contra o Mercado Pago), então liberar qualquer
 * origem é seguro e necessário: o app roda tanto nativo quanto como PWA/web
 * em domínios variados.
 */
export function applyCors(req: VercelRequest, res: VercelResponse): boolean {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}
