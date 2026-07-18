import { getRedis } from "./redis";

function keyFor(accountId: string): string {
  return `ticketpark:reservations:${accountId}`;
}

/**
 * Mesmo padrão do ticketStore: guarda o array inteiro de reservas pendentes
 * por conta. Reservas já ativadas (virou ticket) ou canceladas somem do
 * array em vez de ganhar um status — o ticket criado já é o registro que
 * importa a partir daí (ver reservationActivation.ts).
 */
export async function getReservations(accountId: string): Promise<unknown[]> {
  return (await getRedis().get<unknown[]>(keyFor(accountId))) ?? [];
}

export async function saveReservations(accountId: string, reservations: unknown[]): Promise<void> {
  await getRedis().set(keyFor(accountId), reservations);
}
