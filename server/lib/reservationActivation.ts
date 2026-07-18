import { randomUUID } from "node:crypto";
import { getReservations, saveReservations } from "./reservationStore";
import { getTickets, saveTickets } from "./ticketStore";

interface StoredReservation {
  id: string;
  plate: string;
  vehicleModel?: string;
  vehicleType: string;
  scheduledDate: string;
  createdAt: string;
}

const BRAZIL_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;

// Brasil não observa horário de verão desde 2019 — um deslocamento fixo de
// UTC-3 já basta pra saber "que dia é hoje" sem precisar de uma lib de fuso
// horário (os servidores da Vercel rodam em UTC).
function todayInBrazil(): string {
  return new Date(Date.now() - BRAZIL_UTC_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Fonte de verdade da "reserva de vaga → check-in automático": chamada a
 * cada leitura de tickets/reservas (sem cron/infra extra — ver decisão em
 * conversa com o usuário), promove pra ticket ativo qualquer reserva cuja
 * data já chegou, usando sempre o relógio do servidor.
 */
export async function activateDueReservations(accountId: string): Promise<void> {
  const reservations = (await getReservations(accountId)) as StoredReservation[];
  const today = todayInBrazil();
  const due = reservations.filter((reservation) => reservation.scheduledDate <= today);
  if (due.length === 0) return;

  const tickets = (await getTickets(accountId)) as Record<string, unknown>[];
  const now = new Date().toISOString();

  for (const reservation of due) {
    tickets.push({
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

  await Promise.all([saveTickets(accountId, tickets), saveReservations(accountId, remaining)]);
}
