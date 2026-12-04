import { casSet, versionedGet, VersionConflictError, VersionedValue } from "./casStore";

function keyFor(accountId: string): string {
  return `ticketpark:tickets:${accountId}`;
}

function versionKeyFor(accountId: string): string {
  return `ticketpark:tickets:${accountId}:version`;
}

/** Rejeição por dado inválido do cliente — o handler HTTP responde 400, não 500. */
export class TicketValidationError extends Error {}

export { VersionConflictError as TicketVersionConflictError };

/**
 * Guarda o array inteiro de tickets (ativos + fechados) por conta, no mesmo
 * formato que o app já usa localmente — o servidor só troca de lugar com o
 * AsyncStorage, sem duplicar regras de cálculo/validação, que continuam no
 * cliente (ver TicketApiDataSource).
 *
 * `saveTickets` exige a versão lida junto com `getTicketsWithVersion` (lock
 * otimista via Lua/EVAL, ver casStore.ts) — sem isso, dois dispositivos na
 * mesma conta fazendo leitura→modificação→gravação ao mesmo tempo faziam o
 * último POST apagar silenciosamente o que o outro tinha acabado de salvar.
 */
export async function getTicketsWithVersion(accountId: string): Promise<VersionedValue<unknown[]>> {
  return versionedGet<unknown[]>(keyFor(accountId), versionKeyFor(accountId), []);
}

/** Leitura simples pra quem só precisa consultar, sem gravar depois (ex: relatórios). */
export async function getTickets(accountId: string): Promise<unknown[]> {
  return (await getTicketsWithVersion(accountId)).value;
}

/**
 * Grava só se `expectedVersion` ainda bater com a versão atual no Redis. Em
 * conflito, lança `TicketVersionConflictError` com a lista/versão reais —
 * quem chamou deve reaplicar a própria mudança sobre esse dado fresco e
 * tentar de novo, em vez de sobrescrever um estado que não viu.
 */
export async function saveTickets(accountId: string, tickets: unknown[], expectedVersion: number): Promise<number> {
  return casSet<unknown[]>(keyFor(accountId), versionKeyFor(accountId), expectedVersion, tickets, []);
}
