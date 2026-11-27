import { getRedis } from "./redis";

function keyFor(accountId: string): string {
  return `ticketpark:parking-config:${accountId}`;
}

/**
 * Mesmo padrão do ticketStore/reservationStore: guarda o objeto de
 * configuração do pátio (nome, CNPJ, tarifas etc.) por conta. `null` quando a
 * conta nunca salvou nada ainda — o cliente decide o default nesse caso (ver
 * ParkingConfigApiDataSource), o servidor só guarda o que recebe.
 */
export async function getParkingConfig(accountId: string): Promise<Record<string, unknown> | null> {
  return await getRedis().get<Record<string, unknown>>(keyFor(accountId));
}

export async function saveParkingConfig(accountId: string, config: Record<string, unknown>): Promise<void> {
  await getRedis().set(keyFor(accountId), config);
}
