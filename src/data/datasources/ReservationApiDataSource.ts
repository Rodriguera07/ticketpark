import * as Crypto from "expo-crypto";
import { NewReservationInput, Reservation } from "@/domain/entities/Reservation";
import { authHeaders } from "@/data/services/authToken";

interface ApiErrorBody {
  error?: string;
}

const MAX_SAVE_ATTEMPTS = 5;

/**
 * Lançado quando o servidor rejeita uma gravação porque a versão esperada
 * (lida junto com o `fetchAll` que precedeu essa gravação) não é mais a
 * atual — outro dispositivo/aba na mesma conta salvou no meio tempo. Quem usa
 * esta classe (sempre `withRetry`, abaixo) relê e reaplica a mudança sobre o
 * dado atual em vez de tentar de novo "cego" com o array antigo.
 */
export class ReservationVersionConflictError extends Error {
  constructor(public readonly currentReservations: Reservation[], public readonly currentVersion: number) {
    super("As reservas foram alteradas por outro dispositivo nesse meio tempo.");
    this.name = "ReservationVersionConflictError";
  }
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
  private async fetchAll(): Promise<{ reservations: Reservation[]; version: number }> {
    let response: Response;
    try {
      response = await fetch(
        `${this.requireBaseUrl()}/api/tickets?resource=reservations&accountId=${encodeURIComponent(this.accountId)}`,
        { headers: await authHeaders() }
      );
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as
      | ({ reservations?: Reservation[]; version?: number } & ApiErrorBody)
      | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível carregar as reservas agora.");
    }
    return { reservations: data?.reservations ?? [], version: data?.version ?? 0 };
  }

  /** Grava só se `expectedVersion` ainda bater com a versão atual no servidor — lock
   * otimista (ver server/lib/casStore.ts). Em conflito (409), lança
   * `ReservationVersionConflictError` com a lista/versão reais, pra quem chamou reaplicar. */
  private async saveAll(reservations: Reservation[], expectedVersion: number): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.requireBaseUrl()}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ accountId: this.accountId, resource: "reservations", reservations, expectedVersion }),
      });
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as
      | ({ reservations?: Reservation[]; version?: number } & ApiErrorBody)
      | null;

    if (response.status === 409) {
      throw new ReservationVersionConflictError(data?.reservations ?? [], data?.version ?? expectedVersion);
    }
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível salvar as reservas agora.");
    }
  }

  /**
   * Toda mutação segue o mesmo formato: parte da lista mais recente, aplica a
   * mudança (`apply`) e tenta gravar com a versão que acabou de ler. Se o
   * servidor responder 409 (outro dispositivo gravou primeiro), relê a lista
   * atual e manda `apply` rodar de novo por cima dela — até `MAX_SAVE_ATTEMPTS`
   * vezes — em vez de perder a mudança ou sobrescrever a do outro.
   */
  private async withRetry<T>(apply: (reservations: Reservation[]) => { reservations: Reservation[]; result: T }): Promise<T> {
    let { reservations, version } = await this.fetchAll();
    for (let attempt = 1; attempt <= MAX_SAVE_ATTEMPTS; attempt++) {
      const { reservations: nextReservations, result } = apply(reservations);
      try {
        await this.saveAll(nextReservations, version);
        return result;
      } catch (error) {
        if (error instanceof ReservationVersionConflictError && attempt < MAX_SAVE_ATTEMPTS) {
          reservations = error.currentReservations;
          version = error.currentVersion;
          continue;
        }
        throw error;
      }
    }
    // Inalcançável: o loop acima sempre retorna ou lança antes de terminar.
    throw new Error("Não foi possível salvar as reservas agora.");
  }

  async list(): Promise<Reservation[]> {
    const { reservations } = await this.fetchAll();
    return [...reservations].sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  }

  async create(input: NewReservationInput): Promise<Reservation> {
    return this.withRetry((reservations) => {
      const reservation: Reservation = {
        id: Crypto.randomUUID(),
        plate: input.plate,
        vehicleModel: input.vehicleModel,
        vehicleType: input.vehicleType,
        scheduledDate: input.scheduledDate,
        createdAt: new Date().toISOString(),
      };

      return { reservations: [...reservations, reservation], result: reservation };
    });
  }

  async cancel(id: string): Promise<void> {
    await this.withRetry((reservations) => ({
      reservations: reservations.filter((reservation) => reservation.id !== id),
      result: undefined,
    }));
  }
}
