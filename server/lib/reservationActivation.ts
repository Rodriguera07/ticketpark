import { randomUUID } from "node:crypto";
import { getReservationsWithVersion, saveReservations, ReservationVersionConflictError } from "./reservationStore";
import { getTicketsWithVersion, saveTickets, TicketVersionConflictError } from "./ticketStore";

interface StoredReservation {
  id: string;
  plate: string;
  vehicleModel?: string;
  vehicleType: string;
  scheduledDate: string;
  createdAt: string;
}

interface StoredTicket {
  plate: string;
  status: string;
  [key: string]: unknown;
}

const BRAZIL_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 5;

// Brasil não observa horário de verão desde 2019 — um deslocamento fixo de
// UTC-3 já basta pra saber "que dia é hoje" sem precisar de uma lib de fuso
// horário (os servidores da Vercel rodam em UTC).
function todayInBrazil(): string {
  return new Date(Date.now() - BRAZIL_UTC_OFFSET_MS).toISOString().slice(0, 10);
}

// Cópia local de src/shared/utils/formatters.ts normalizePlate — server/ é um
// deployment Vercel separado, sem acesso ao código do app (ver duplicação
// equivalente de PLAN_TABLE em server/lib/plans.ts).
function normalizePlate(plate: string): string {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Fonte de verdade da "reserva de vaga → check-in automático": chamada a
 * cada leitura de tickets/reservas (sem cron/infra extra — ver decisão em
 * conversa com o usuário), promove pra ticket ativo qualquer reserva cuja
 * data já chegou, usando sempre o relógio do servidor.
 *
 * Reler+reaplicar em loop (em vez de ler uma vez e gravar) é o que evita a
 * corrida de duas chamadas concorrentes (dois dispositivos pollando ao mesmo
 * tempo, ou o poll de tickets e o de reservas caindo juntos) promoverem a
 * MESMA reserva duas vezes: a segunda tentativa, ao perder o CAS, relê o
 * estado já atualizado pela primeira — onde a reserva já não está mais "due"
 * — e simplesmente não tem mais nada a fazer.
 */
export async function activateDueReservations(accountId: string): Promise<void> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const { value: reservationsValue, version: reservationsVersion } = await getReservationsWithVersion(accountId);
    const reservations = reservationsValue as StoredReservation[];
    const today = todayInBrazil();
    const due = reservations.filter((reservation) => reservation.scheduledDate <= today);
    if (due.length === 0) return;

    const { value: ticketsValue, version: ticketsVersion } = await getTicketsWithVersion(accountId);
    const tickets = ticketsValue as StoredTicket[];
    const now = new Date().toISOString();

    const activePlates = new Set(
      tickets.filter((ticket) => ticket.status === "active").map((ticket) => normalizePlate(ticket.plate))
    );

    const nextTickets = [...tickets];
    for (const reservation of due) {
      // O carro já foi registrado manualmente antes de a ativação automática
      // rodar (chegou antes do previsto, ou o operador deu entrada sem notar
      // a reserva) — criar outro ticket ativo pra mesma placa duplicaria a
      // ocupação e deixaria a saída ambígua (dois tickets pro mesmo carro).
      // A reserva ainda é descartada abaixo: seu objetivo (veículo no pátio)
      // já foi cumprido por outro caminho.
      if (activePlates.has(normalizePlate(reservation.plate))) continue;
      activePlates.add(normalizePlate(reservation.plate));

      nextTickets.push({
        id: randomUUID(),
        plate: reservation.plate,
        vehicleModel: reservation.vehicleModel,
        vehicleType: reservation.vehicleType,
        spot: undefined,
        entryTime: now,
        exitTime: null,
        status: "active",
        amount: null,
        billingMode: null,
        baseAmount: null,
        additionalAmount: null,
        paymentMethod: null,
      });
    }
    const remaining = reservations.filter((reservation) => reservation.scheduledDate > today);

    try {
      // Grava tickets primeiro: se o CAS de reservas falhar depois, a próxima
      // tentativa relê tickets (já com as promoções desta rodada) e reservas
      // (ainda com os itens "due" desta rodada) e recalcula activePlates do
      // zero sobre o estado fresco — a pior consequência de uma falha só no
      // segundo CAS é tentar de novo, nunca duplicar.
      await saveTickets(accountId, nextTickets, ticketsVersion);
      await saveReservations(accountId, remaining, reservationsVersion);
      return;
    } catch (error) {
      if (
        (error instanceof TicketVersionConflictError || error instanceof ReservationVersionConflictError) &&
        attempt < MAX_ATTEMPTS
      ) {
        continue;
      }
      // Ativação automática é best-effort: não deixa uma corrida persistente
      // (ou um erro de rede do Redis) derrubar a resposta de GET /api/tickets
      // inteira — a próxima leitura tenta de novo.
      console.error("activateDueReservations falhou após tentativas", error);
      return;
    }
  }
}
