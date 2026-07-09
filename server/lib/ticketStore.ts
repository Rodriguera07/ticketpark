import { getRedis } from "./redis";

function keyFor(accountId: string): string {
  return `ticketpark:tickets:${accountId}`;
}

/**
 * Guarda o array inteiro de tickets (ativos + fechados) por conta, no mesmo
 * formato que o app já usa localmente — o servidor só troca de lugar com o
 * AsyncStorage, sem duplicar regras de cálculo/validação, que continuam no
 * cliente (ver TicketApiDataSource).
 */
export async function getTickets(accountId: string): Promise<unknown[]> {
  return (await getRedis().get<unknown[]>(keyFor(accountId))) ?? [];
}

export async function saveTickets(accountId: string, tickets: unknown[]): Promise<void> {
  await getRedis().set(keyFor(accountId), tickets);
}
