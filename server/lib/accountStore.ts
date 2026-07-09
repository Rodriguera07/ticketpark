import { getRedis } from "./redis";

export type AccountProvider = "password" | "google";

export interface StoredAccount {
  id: string;
  email: string;
  salt: string;
  passwordHash: string;
  provider: AccountProvider;
  failedAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
}

function keyFor(email: string): string {
  return `ticketpark:account:${email.trim().toLowerCase()}`;
}

export async function getAccount(email: string): Promise<StoredAccount | null> {
  return (await getRedis().get<StoredAccount>(keyFor(email))) ?? null;
}

export async function saveAccount(account: StoredAccount): Promise<void> {
  await getRedis().set(keyFor(account.email), account);
}

/**
 * Cria a conta só se a chave ainda não existir (SET ... NX é atômico no
 * Redis) — evita que dois cadastros concorrentes para o mesmo e-mail
 * passem ambos por um "getAccount" antes que qualquer um tenha salvo.
 * Retorna false se já existia uma conta com esse e-mail.
 */
export async function createAccountIfAbsent(account: StoredAccount): Promise<boolean> {
  const result = await getRedis().set(keyFor(account.email), account, { nx: true });
  return result !== null;
}
