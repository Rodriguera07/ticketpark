import { Redis } from "@upstash/redis";

let client: Redis | null = null;

// Redis.fromEnv() lê UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN,
// injetadas automaticamente ao conectar uma integração de Redis (Vercel
// Marketplace > Storage) a este projeto.
export function getRedis(): Redis {
  if (!client) {
    client = Redis.fromEnv();
  }
  return client;
}
