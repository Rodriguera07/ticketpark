import { casSet, forceSet, versionedGet, VersionConflictError, VersionedValue } from "./casStore";

function keyFor(accountId: string): string {
  return `ticketpark:tickets:${accountId}`;
}

function versionKeyFor(accountId: string): string {
  return `ticketpark:tickets:${accountId}:version`;
}

/** Rejeição por dado inválido do cliente — o handler HTTP responde 400, não 500. */
export class TicketValidationError extends Error {}

export { VersionConflictError as TicketVersionConflictError };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Única regra que o servidor de fato impõe sobre o conteúdo dos tickets (o
 * resto do cálculo/validação continua no cliente, ver comentário de
 * `saveTickets`): um ticket fechado com `chargedViaCieloTerminal: true` (saída
 * cobrada de verdade na maquininha Cielo Smart, ver Ticket.ts e
 * TicketsContext.finalizeTicket) precisa chegar com `cieloAuthCode` e
 * `cieloTransactionCode` preenchidos. Sem essa checagem, nada impedia salvar
 * um ticket afirmando "cobrei na maquininha" sem nenhum comprovante de
 * transação — exatamente o bypass apontado na certificação da Cielo. Tickets
 * em dinheiro ou com pagamento combinado por fora do app (chargedViaCieloTerminal
 * false/ausente — decisão de produto confirmada) não são afetados.
 */
function validateTickets(tickets: unknown[]): void {
  for (const raw of tickets) {
    if (!raw || typeof raw !== "object") continue;
    const ticket = raw as Record<string, unknown>;
    if (ticket.status !== "closed" || ticket.chargedViaCieloTerminal !== true) continue;

    if (!isNonEmptyString(ticket.cieloAuthCode) || !isNonEmptyString(ticket.cieloTransactionCode)) {
      throw new TicketValidationError(
        "Saída marcada como cobrada na maquininha Cielo Smart sem comprovante de transação (cieloAuthCode/cieloTransactionCode) — não foi salva."
      );
    }
  }
}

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
 *
 * `expectedVersion` ausente (`undefined`) = cliente legado (app mobile já
 * instalado antes deste lock otimista existir, que nunca manda esse campo —
 * ver server/api/tickets.ts). Nesse caso grava sem checar versão, exatamente
 * como o servidor fazia antes: sem isso, todo app já publicado pararia de
 * registrar entrada/saída até ser atualizado via loja.
 */
export async function saveTickets(accountId: string, tickets: unknown[], expectedVersion?: number): Promise<number> {
  validateTickets(tickets);
  if (expectedVersion === undefined) {
    return forceSet<unknown[]>(keyFor(accountId), versionKeyFor(accountId), tickets);
  }
  return casSet<unknown[]>(keyFor(accountId), versionKeyFor(accountId), expectedVersion, tickets, []);
}
