// O app grava a lista inteira de cada vez, e nenhuma ação dele remove mais de um
// item (cancelar uma entrada ou uma reserva). Uma gravação que some com vários é
// um aparelho com lista velha/vazia: aceitar apagaria veículos ou reservas reais.
export const MAX_REMOVALS_PER_SAVE = 1;

function idOf(item: unknown): unknown {
  return item && typeof item === "object" ? (item as { id?: unknown }).id : undefined;
}

export function countMissing(stored: unknown[], incoming: unknown[]): number {
  const incomingIds = new Set(incoming.map(idOf));
  return stored.filter((item) => !incomingIds.has(idOf(item))).length;
}
