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
  // Quantas vezes a conta já foi bloqueada por tentativas erradas (bloqueio progressivo).
  lockoutCount?: number;
  createdAt: string;
}

function keyFor(email: string): string {
  return `ticketpark:account:${email.trim().toLowerCase()}`;
}

// Contas são armazenadas por e-mail (chave natural do cadastro), mas o
// resto do sistema (tickets, assinatura) identifica a conta por id — esse
// índice reverso é o que permite achar `createdAt` (fonte de verdade do
// período grátis) a partir só do accountId, sem expor e-mail nas outras APIs.
function idIndexKeyFor(id: string): string {
  return `ticketpark:account-id:${id}`;
}

export async function getAccount(email: string): Promise<StoredAccount | null> {
  return (await getRedis().get<StoredAccount>(keyFor(email))) ?? null;
}

export async function getAccountById(id: string): Promise<StoredAccount | null> {
  const email = await getRedis().get<string>(idIndexKeyFor(id));
  if (!email) return null;
  return getAccount(email);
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
  const wasCreated = result !== null;
  if (wasCreated) {
    await getRedis().set(idIndexKeyFor(account.id), account.email);
  }
  return wasCreated;
}
