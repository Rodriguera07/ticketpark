import { createHmac, timingSafeEqual } from "crypto";

// 60 dias — sessão de app "fica logado", mas com prazo, não indefinida.
const SESSION_DURATION_MS = 60 * 24 * 60 * 60 * 1000;

interface TokenPayload {
  accountId: string;
  exp: number;
}

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("Configuração de sessão ausente no servidor (SESSION_SECRET).");
  }
  return secret;
}

function sign(payloadB64: string): string {
  return createHmac("sha256", getSecret()).update(payloadB64).digest("hex");
}

/**
 * Token de sessão assinado (HMAC-SHA256), stateless — sem tabela de sessões
 * no Redis. Formato: <payload base64url>.<assinatura hex>. Emitido em
 * login/register/google-login, verificado em toda chamada autenticada (ver
 * requireAuth em auth.ts) — é o que substitui confiar cegamente num
 * accountId mandado solto pelo cliente.
 */
export function createSessionToken(accountId: string): string {
  const payload: TokenPayload = { accountId, exp: Date.now() + SESSION_DURATION_MS };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${payloadB64}.${sign(payloadB64)}`;
}

export function verifySessionToken(token: string): { accountId: string } | null {
  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return null;

  const expectedSignature = sign(payloadB64);
  const provided = Buffer.from(signature, "hex");
  const expected = Buffer.from(expectedSignature, "hex");
  if (provided.length !== expected.length || !timingSafeEqual(new Uint8Array(provided), new Uint8Array(expected))) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as TokenPayload;
    if (typeof payload.accountId !== "string" || typeof payload.exp !== "number") return null;
    if (Date.now() > payload.exp) return null;
    return { accountId: payload.accountId };
  } catch {
    return null;
  }
}
