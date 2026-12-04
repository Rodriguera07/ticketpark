import { casSet, forceSet, versionedGet, VersionConflictError, VersionedValue } from "./casStore";

function keyFor(accountId: string): string {
  return `ticketpark:reservations:${accountId}`;
}

function versionKeyFor(accountId: string): string {
  return `ticketpark:reservations:${accountId}:version`;
}

export { VersionConflictError as ReservationVersionConflictError };

/**
 * Mesmo padrão do ticketStore: guarda o array inteiro de reservas pendentes
 * por conta. Reservas já ativadas (virou ticket) ou canceladas somem do
 * array em vez de ganhar um status — o ticket criado já é o registro que
 * importa a partir daí (ver reservationActivation.ts).
 *
 * `saveReservations` exige a versão lida junto com `getReservationsWithVersion`
 * (lock otimista via Lua/EVAL, ver casStore.ts) pelo mesmo motivo do
 * ticketStore: evitar que dois dispositivos/polls concorrentes se apaguem.
 */
export async function getReservationsWithVersion(accountId: string): Promise<VersionedValue<unknown[]>> {
  return versionedGet<unknown[]>(keyFor(accountId), versionKeyFor(accountId), []);
}

export async function getReservations(accountId: string): Promise<unknown[]> {
  return (await getReservationsWithVersion(accountId)).value;
}

// expectedVersion ausente = cliente legado (ver ticketStore.saveTickets) — grava
// sem checar versão pra não quebrar app mobile já instalado.
export async function saveReservations(
  accountId: string,
  reservations: unknown[],
  expectedVersion?: number
): Promise<number> {
  if (expectedVersion === undefined) {
    return forceSet<unknown[]>(keyFor(accountId), versionKeyFor(accountId), reservations);
  }
  return casSet<unknown[]>(keyFor(accountId), versionKeyFor(accountId), expectedVersion, reservations, []);
}
