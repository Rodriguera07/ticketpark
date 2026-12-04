import { casSet, forceSet, versionedGet, VersionConflictError, VersionedValue } from "./casStore";

function keyFor(accountId: string): string {
  return `ticketpark:parking-config:${accountId}`;
}

function versionKeyFor(accountId: string): string {
  return `ticketpark:parking-config:${accountId}:version`;
}

export { VersionConflictError as ParkingConfigVersionConflictError };

/**
 * Mesmo padrão do ticketStore/reservationStore: guarda o objeto de
 * configuração do pátio (nome, CNPJ, tarifas etc.) por conta. `null` quando a
 * conta nunca salvou nada ainda — o cliente decide o default nesse caso (ver
 * ParkingConfigApiDataSource), o servidor só guarda o que recebe.
 *
 * `saveParkingConfig` exige a versão lida junto com `getParkingConfigWithVersion`
 * (lock otimista via Lua/EVAL, ver casStore.ts) pelo mesmo motivo dos outros
 * stores: dois dispositivos salvando configurações diferentes ao mesmo tempo
 * não podem mais se apagar silenciosamente.
 */
export async function getParkingConfigWithVersion(
  accountId: string
): Promise<VersionedValue<Record<string, unknown> | null>> {
  return versionedGet<Record<string, unknown> | null>(keyFor(accountId), versionKeyFor(accountId), null);
}

export async function getParkingConfig(accountId: string): Promise<Record<string, unknown> | null> {
  return (await getParkingConfigWithVersion(accountId)).value;
}

// expectedVersion ausente = cliente legado (ver ticketStore.saveTickets) — grava
// sem checar versão pra não quebrar app mobile já instalado.
export async function saveParkingConfig(
  accountId: string,
  config: Record<string, unknown>,
  expectedVersion?: number
): Promise<number> {
  if (expectedVersion === undefined) {
    return forceSet<Record<string, unknown> | null>(keyFor(accountId), versionKeyFor(accountId), config);
  }
  return casSet<Record<string, unknown> | null>(keyFor(accountId), versionKeyFor(accountId), expectedVersion, config, null);
}
