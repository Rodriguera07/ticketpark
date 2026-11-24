import * as Crypto from "expo-crypto";
import { NewReservationInput, Reservation } from "@/domain/entities/Reservation";
import { authHeaders } from "@/data/services/authToken";

interface ApiErrorBody {
  error?: string;
}

// Reservas antigas (criadas antes da numeração) recebem número pela ordem de
// createdAt, continuando depois do maior número já existente.
function withReservationNumbers(reservations: Reservation[]): Reservation[] {
  let next = reservations.reduce((max, reservation) => Math.max(max, reservation.number ?? 0), 0) + 1;
  const missing = reservations
    .filter((reservation) => reservation.number == null)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const assigned = new Map(missing.map((reservation) => [reservation.id, next++]));
  return reservations.map((reservation) =>
    reservation.number != null ? reservation : { ...reservation, number: assigned.get(reservation.id) }
  );
}

/**
 * Reservas centralizadas no backend (server/api/reservations), por conta —
 * mesmo padrão do TicketApiDataSource: id e o array inteiro são
 * lidos/gravados de uma vez (sem endpoint por item), já que o volume de
 * reservas por conta é baixo e evita mais uma superfície de API.
 */
export class ReservationApiDataSource {
  constructor(
    private readonly accountId: string,
    private readonly apiBaseUrl: string | undefined = process.env.EXPO_PUBLIC_PAYMENT_API_URL
  ) {}

  private requireBaseUrl(): string {
    if (!this.apiBaseUrl) {
      throw new Error("Servidor não configurado (EXPO_PUBLIC_PAYMENT_API_URL ausente).");
    }
    return this.apiBaseUrl;
  }

  // Reservas são atendidas pela mesma função serverless de /api/tickets
  // (?resource=reservations), não por um endpoint próprio — o plano Hobby
  // da Vercel limita a 12 funções por deployment e este projeto já estava
  // no limite (ver server/api/tickets.ts).
  private async getAll(): Promise<Reservation[]> {
    let response: Response;
    try {
      response = await fetch(
        `${this.requireBaseUrl()}/api/tickets?resource=reservations&accountId=${encodeURIComponent(this.accountId)}`,
        { headers: await authHeaders() }
      );
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as ({ reservations: Reservation[] } & ApiErrorBody) | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível carregar as reservas agora.");
    }
    return withReservationNumbers(data?.reservations ?? []);
  }

  private async saveAll(reservations: Reservation[]): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.requireBaseUrl()}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ accountId: this.accountId, resource: "reservations", reservations }),
      });
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as ApiErrorBody | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível salvar as reservas agora.");
    }
  }

  async list(): Promise<Reservation[]> {
    const reservations = await this.getAll();
    return [...reservations].sort(
      (a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || (a.number ?? 0) - (b.number ?? 0)
    );
  }

  async create(input: NewReservationInput): Promise<Reservation> {
    const reservations = await this.getAll();
    const reservation: Reservation = {
      id: Crypto.randomUUID(),
      plate: input.plate,
      vehicleModel: input.vehicleModel,
      vehicleType: input.vehicleType,
      scheduledDate: input.scheduledDate,
      createdAt: new Date().toISOString(),
      number: reservations.reduce((max, item) => Math.max(max, item.number ?? 0), 0) + 1,
    };

    await this.saveAll([...reservations, reservation]);
    return reservation;
  }

  async cancel(id: string): Promise<void> {
    const reservations = await this.getAll();
    await this.saveAll(reservations.filter((reservation) => reservation.id !== id));
  }
}
