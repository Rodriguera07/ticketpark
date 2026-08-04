import { getRedis } from "./redis";

// Bump sempre que o texto da política de privacidade mudar de forma
// relevante — contas que só aceitaram uma versão anterior voltam a cair no
// gate de aceite (ver hasAcceptedVersion / consent-status.ts).
export const PRIVACY_POLICY_VERSION = "2026-08-04";

export type ConsentSource = "register" | "retroactive";

export interface ConsentRecord {
  accountId: string;
  version: string;
  acceptedAt: string;
  source: ConsentSource;
}

function keyFor(accountId: string): string {
  return `ticketpark:consent:${accountId}`;
}

/**
 * Guarda todo o histórico de aceites por conta (não só o mais recente) —
 * é o "log de consentimento" propriamente dito: prova de quando e o que foi
 * aceito, inclusive se a política mudar de versão no futuro.
 */
export async function getConsentRecords(accountId: string): Promise<ConsentRecord[]> {
  return (await getRedis().get<ConsentRecord[]>(keyFor(accountId))) ?? [];
}

export async function addConsentRecord(accountId: string, record: ConsentRecord): Promise<void> {
  const current = await getConsentRecords(accountId);
  await getRedis().set(keyFor(accountId), [...current, record]);
}

export async function hasAcceptedVersion(accountId: string, version: string): Promise<boolean> {
  const records = await getConsentRecords(accountId);
  return records.some((record) => record.version === version);
}
