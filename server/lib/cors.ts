import type { VercelRequest, VercelResponse } from "@vercel/node";

/**
 * Sem cookies (autorização é por Bearer token no header Authorization, ver
 * lib/auth.ts), então liberar qualquer origem é seguro e necessário: o app
 * roda tanto nativo quanto como PWA/web em domínios variados. Precisa
 * explicitamente permitir o header Authorization aqui, senão o preflight
 * OPTIONS do navegador bloqueia a chamada antes dela sair (some como erro de
 * rede genérico no cliente, sem nenhum log do lado do servidor).
 */
export function applyCors(req: VercelRequest, res: VercelResponse): boolean {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}
