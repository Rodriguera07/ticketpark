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

interface TicketLike {
  id?: unknown;
  status?: unknown;
  paymentMethod?: unknown;
  cieloAuthCode?: unknown;
  cieloTransactionCode?: unknown;
}

// Mantido em sincronia manual com PaymentMethod em src/domain/entities/Ticket.ts
// — duplicado porque o server não importa código de src/ (bundles/targets
// separados).
const CARD_PAYMENT_METHODS = new Set(["pix", "credit", "debit"]);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Fecha o bypass apontado pela certificação da Cielo ("é possível liberar o
 * veículo sem a realização efetiva de um pagamento"): o app já para de
 * chamar a maquininha antes de finalizar (ver TicketsContext.finalizeTicket),
 * mas isso por si só é só uma regra do cliente — um APK modificado, ou uma
 * chamada direta pra essa API com um token de sessão válido, ainda
 * conseguiria mandar um ticket com `status: "closed"` e `paymentMethod:
 * "credit"` sem nunca ter acionado a Cielo. Como o endpoint recebe o array
 * inteiro de tickets a cada save (não um diff), a defesa aqui é: qualquer
 * ticket que esteja "closed" com forma de pagamento eletrônica *nesta
 * gravação* mas não estivesse "closed" na gravação anterior (ou seja, está
 * sendo fechado agora) precisa trazer `cieloAuthCode`/`cieloTransactionCode`
 * — o comprovante que só existe se `CieloSmartPaymentModule.checkoutOrder`
 * realmente confirmou o pagamento (ver CieloSmartPaymentService.ts). Tickets
 * já fechados antes (histórico anterior a essa validação, ou já validados
 * numa gravação passada) não são reexigidos, senão qualquer save futuro
 * (ex: registrar uma entrada nova) quebraria pra contas com dados antigos.
 *
 * Isso não é uma verificação criptográfica — a Cielo LIO Local não expõe uma
 * API de consulta server-to-server (a "Consulta de Pedido avulso" também é
 * via deep-link no aparelho, não uma REST API que este backend possa chamar).
 * Um cliente adversário ainda poderia inventar strings de comprovante. O que
 * isso fecha é a classe de bug que a certificação encontrou: liberar sem
 * *nenhuma* tentativa de comprovação.
 */
export function findTicketPaymentProofViolation(previousTickets: unknown[], incomingTickets: unknown[]): string | null {
  const previousById = new Map<unknown, TicketLike>();
  for (const raw of previousTickets) {
    const ticket = raw as TicketLike;
    if (ticket && typeof ticket === "object" && "id" in ticket) {
      previousById.set(ticket.id, ticket);
    }
  }

  for (const raw of incomingTickets) {
    const ticket = raw as TicketLike;
    if (!ticket || typeof ticket !== "object") continue;
    if (ticket.status !== "closed") continue;
    if (typeof ticket.paymentMethod !== "string" || !CARD_PAYMENT_METHODS.has(ticket.paymentMethod)) continue;

    const previous = previousById.get(ticket.id);
    const wasAlreadyClosed = previous?.status === "closed";
    if (wasAlreadyClosed) continue;

    if (!isNonEmptyString(ticket.cieloAuthCode) || !isNonEmptyString(ticket.cieloTransactionCode)) {
      return `Veículo (id ${String(ticket.id)}) não pode ser finalizado como pago em ${ticket.paymentMethod} sem um comprovante de transação confirmado pela Cielo.`;
    }
  }

  return null;
}

/** Rejeição por dado inválido do cliente — o handler HTTP responde 400, não 500. */
export class TicketValidationError extends Error {}

export async function saveTickets(accountId: string, tickets: unknown[]): Promise<void> {
  const previous = await getTickets(accountId);
  const violation = findTicketPaymentProofViolation(previous, tickets);
  if (violation) {
    throw new TicketValidationError(violation);
  }

  await getRedis().set(keyFor(accountId), tickets);
}
