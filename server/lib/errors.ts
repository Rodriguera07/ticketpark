import type { VercelResponse } from "@vercel/node";

/**
 * Resposta 500 segura: o detalhe real (stack, mensagem de Redis/Mercado Pago,
 * variável de ambiente ausente...) vai só pro log do servidor; o cliente
 * recebe apenas a mensagem genérica — não expõe a infraestrutura a quem
 * estiver sondando a API.
 */
export function sendServerError(res: VercelResponse, error: unknown, publicMessage: string): void {
  console.error(publicMessage, error);
  res.status(500).json({ error: publicMessage });
}

/** Limites de entrada — scrypt/Redis não devem processar payloads gigantes. */
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MAX_LENGTH = 128;
