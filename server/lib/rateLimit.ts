import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createHash } from "crypto";
import { getRedis } from "./redis";

/**
 * IP do cliente. Na Vercel o cabeçalho x-forwarded-for é reescrito pela
 * própria plataforma (o primeiro valor é o IP real da conexão), então não dá
 * pra forjar mandando o cabeçalho do lado do cliente.
 */
export function clientIp(req: VercelRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  const raw = (Array.isArray(forwarded) ? forwarded[0] : forwarded) ?? req.headers["x-real-ip"] ?? "unknown";
  return String(raw).split(",")[0].trim() || "unknown";
}

// Hash curto: a chave no Redis não guarda e-mail/IP em texto puro (LGPD).
function hashPart(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

interface RateLimitOptions {
  /** Nome do limite (ex: "login-ip"). */
  name: string;
  /** Identificador do limite (IP, e-mail+IP...). */
  id: string;
  limit: number;
  windowSeconds: number;
}

/**
 * Janela fixa no Redis (INCR + EXPIRE). Retorna true se a requisição foi
 * BLOQUEADA — nesse caso já respondeu 429 com Retry-After e quem chamou deve
 * dar `return`. Se o Redis falhar, deixa passar (fail-open): o limite é uma
 * camada extra, não deve derrubar o login de todo mundo numa indisponibilidade.
 */
export async function isRateLimited(res: VercelResponse, options: RateLimitOptions): Promise<boolean> {
  const { name, id, limit, windowSeconds } = options;
  const key = `ticketpark:rl:${name}:${hashPart(id)}`;

  try {
    const redis = getRedis();
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, windowSeconds);
    }
    if (count <= limit) return false;

    let retryAfter = await redis.ttl(key);
    if (typeof retryAfter !== "number" || retryAfter < 0) {
      retryAfter = windowSeconds;
      await redis.expire(key, windowSeconds);
    }
    res.setHeader("Retry-After", String(retryAfter));
    const minutes = Math.max(1, Math.ceil(retryAfter / 60));
    res.status(429).json({ error: `Muitas tentativas. Aguarde ${minutes} minuto(s) e tente de novo.` });
    return true;
  } catch (error) {
    console.error("rate limit indisponível (liberando)", name, error);
    return false;
  }
}

/** Zera um contador (ex: login bem-sucedido limpa o limite por e-mail). */
export async function resetRateLimit(name: string, id: string): Promise<void> {
  try {
    await getRedis().del(`ticketpark:rl:${name}:${hashPart(id)}`);
  } catch {
    // sem Redis: nada a limpar
  }
}

/** Bloqueio progressivo por conta: 5 min, 15 min, 1 h, 4 h (teto) a cada nova rodada de falhas. */
const LOCKOUT_MINUTES = [5, 15, 60, 240] as const;
export function lockoutDurationMs(previousLockouts: number): number {
  return LOCKOUT_MINUTES[Math.min(previousLockouts, LOCKOUT_MINUTES.length - 1)] * 60_000;
}
