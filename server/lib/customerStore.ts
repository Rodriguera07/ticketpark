import { getRedis } from "./redis";

function keyFor(accountId: string): string {
  return `ticketpark:asaas_customer:${accountId}`;
}

export async function getCustomerId(accountId: string): Promise<string | null> {
  return (await getRedis().get<string>(keyFor(accountId))) ?? null;
}

export async function saveCustomerId(accountId: string, customerId: string): Promise<void> {
  await getRedis().set(keyFor(accountId), customerId);
}
