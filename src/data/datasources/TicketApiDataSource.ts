import * as Crypto from "expo-crypto";
import { CieloPaymentProof, NewTicketInput, PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { calculateTicketAmount, PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { authHeaders } from "@/data/services/authToken";
import { normalizePlate } from "@/shared/utils/formatters";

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
export class TicketVersionConflictError extends Error {
  constructor(public readonly currentTickets: Ticket[], public readonly currentVersion: number) {
    super("A lista de veículos foi alterada por outro dispositivo nesse meio tempo.");
    this.name = "TicketVersionConflictError";
  }
}

/**
 * Tickets centralizados no backend (server/api/tickets), por conta — ao
 * contrário do antigo TicketLocalDataSource, que guardava o pátio isolado por
 * navegador/aparelho no AsyncStorage, fazendo uma entrada dada na web nunca
 * aparecer no app mobile logado na mesma conta. Id/cálculo de valores
 * continuam no cliente, só o armazenamento virou remoto.
 */
export class TicketApiDataSource {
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

  private async fetchAll(): Promise<{ tickets: Ticket[]; version: number }> {
    let response: Response;
    try {
      response = await fetch(
        `${this.requireBaseUrl()}/api/tickets?accountId=${encodeURIComponent(this.accountId)}`,
        { headers: await authHeaders() }
      );
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as
      | ({ tickets?: Ticket[]; version?: number } & ApiErrorBody)
      | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível carregar os veículos agora.");
    }
    return { tickets: data?.tickets ?? [], version: data?.version ?? 0 };
  }

  /** Grava só se `expectedVersion` ainda bater com a versão atual no servidor — lock
   * otimista (ver server/lib/casStore.ts). Em conflito (409), lança
   * `TicketVersionConflictError` com a lista/versão reais, pra quem chamou reaplicar. */
  private async saveAll(tickets: Ticket[], expectedVersion: number): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.requireBaseUrl()}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ accountId: this.accountId, tickets, expectedVersion }),
      });
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as
      | ({ tickets?: Ticket[]; version?: number } & ApiErrorBody)
      | null;

    if (response.status === 409) {
      throw new TicketVersionConflictError(data?.tickets ?? [], data?.version ?? expectedVersion);
    }
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível salvar os veículos agora.");
    }
  }

  /**
   * Toda mutação segue o mesmo formato: parte da lista mais recente, aplica a
   * mudança (`apply`) e tenta gravar com a versão que acabou de ler. Se o
   * servidor responder 409 (outro dispositivo gravou primeiro), relê a lista
   * atual e manda `apply` rodar de novo por cima dela — até `MAX_SAVE_ATTEMPTS`
   * vezes — em vez de perder a mudança ou sobrescrever a do outro.
   */
  private async withRetry<T>(apply: (tickets: Ticket[]) => { tickets: Ticket[]; result: T }): Promise<T> {
    let { tickets, version } = await this.fetchAll();
    for (let attempt = 1; attempt <= MAX_SAVE_ATTEMPTS; attempt++) {
      const { tickets: nextTickets, result } = apply(tickets);
      try {
        await this.saveAll(nextTickets, version);
        return result;
      } catch (error) {
        if (error instanceof TicketVersionConflictError && attempt < MAX_SAVE_ATTEMPTS) {
          tickets = error.currentTickets;
          version = error.currentVersion;
          continue;
        }
        throw error;
      }
    }
    // Inalcançável: o loop acima sempre retorna ou lança antes de terminar.
    throw new Error("Não foi possível salvar os veículos agora.");
  }

  async getAllTickets(): Promise<Ticket[]> {
    return (await this.fetchAll()).tickets;
  }

  async getActiveTickets(): Promise<Ticket[]> {
    const { tickets } = await this.fetchAll();
    return tickets.filter((ticket) => ticket.status === "active");
  }

  async getTicketById(id: string): Promise<Ticket | null> {
    const { tickets } = await this.fetchAll();
    return tickets.find((ticket) => ticket.id === id) ?? null;
  }

  async getAccumulatedRevenue(): Promise<number> {
    const { tickets } = await this.fetchAll();
    return tickets.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0);
  }

  async getTicketsClosedBetween(startDate: Date, endDate: Date): Promise<Ticket[]> {
    const { tickets } = await this.fetchAll();
    const start = startDate.getTime();
    const end = endDate.getTime();

    return tickets.filter((ticket) => {
      if (ticket.status !== "closed" || !ticket.exitTime) return false;
      const exitTime = new Date(ticket.exitTime).getTime();
      return exitTime >= start && exitTime <= end;
    });
  }

  async getClosedTickets(): Promise<Ticket[]> {
    const { tickets } = await this.fetchAll();
    return tickets
      .filter((ticket) => ticket.status === "closed" && ticket.exitTime)
      .sort((a, b) => new Date(b.exitTime as string).getTime() - new Date(a.exitTime as string).getTime());
  }

  async registerEntry(input: NewTicketInput): Promise<Ticket> {
    const normalizedPlate = normalizePlate(input.plate);
    return this.withRetry((tickets) => {
      // Reconfere a cada tentativa, sobre a lista mais fresca possível — sem
      // isso, duas entradas quase simultâneas pra mesma placa (duplo toque, ou
      // Enter do teclado + tap no botão) podiam passar pela checagem do
      // RegisterVehicleEntryUseCase antes de qualquer uma das duas ter
      // persistido, criando dois tickets ativos pro mesmo carro.
      const alreadyActive = tickets.some(
        (ticket) => ticket.status === "active" && normalizePlate(ticket.plate) === normalizedPlate
      );
      if (alreadyActive) {
        throw new Error("Já existe um veículo ativo no pátio com esta placa. Dê saída nele antes de registrar uma nova entrada.");
      }

      const ticket: Ticket = {
        id: Crypto.randomUUID(),
        plate: input.plate,
        vehicleModel: input.vehicleModel,
        vehicleType: input.vehicleType,
        spot: input.spot,
        entryTime: new Date().toISOString(),
        exitTime: null,
        status: "active",
        amount: null,
        billingMode: input.billingMode,
        baseAmount: null,
        additionalAmount: null,
        additionalUnits: null,
        paymentMethod: null,
        cieloAuthCode: null,
        cieloTransactionCode: null,
        chargedViaCieloTerminal: false,
      };

      return { tickets: [...tickets, ticket], result: ticket };
    });
  }

  async finalizeTicket(
    id: string,
    pricingConfig: PricingConfigInput,
    paymentMethod: PaymentMethod | null,
    exitTime: string = new Date().toISOString(),
    cieloProof?: CieloPaymentProof
  ): Promise<Ticket> {
    return this.withRetry((tickets) => {
      const ticket = tickets.find((item) => item.id === id);
      if (!ticket) {
        throw new Error("Ticket não encontrado");
      }
      // Mesma checagem que finalizeTickets (lote) já fazia — sem ela, finalizar duas vezes
      // o mesmo id (dois dispositivos, ou um retry depois de uma resposta perdida de rede)
      // recalcularia o valor por cima de um ticket que já tinha saído, mascarando o que
      // realmente foi cobrado.
      if (ticket.status !== "active") {
        // Mesmo exitTime = a tentativa anterior desta MESMA saída gravou e só a
        // resposta se perdeu na rede: já deu certo, não é erro.
        if (ticket.exitTime === exitTime) return { tickets, result: ticket };
        throw new Error("Este veículo já teve a saída registrada.");
      }

      const breakdown = calculateTicketAmount(
        pricingConfig,
        ticket.vehicleType,
        ticket.entryTime,
        exitTime,
        ticket.billingMode ?? undefined
      );

      const updated: Ticket = {
        ...ticket,
        status: "closed",
        exitTime,
        amount: breakdown.totalAmount,
        billingMode: breakdown.billingMode,
        baseAmount: breakdown.baseAmount,
        additionalAmount: breakdown.additionalAmount,
        additionalUnits: breakdown.additionalUnits,
        paymentMethod,
        cieloAuthCode: cieloProof?.authCode ?? null,
        cieloTransactionCode: cieloProof?.transactionCode ?? null,
        // cieloProof só existe quando chargeCieloSmartPayment confirmou a cobrança
        // de verdade (ver TicketsContext.finalizeTicket) — nunca um valor informativo.
        chargedViaCieloTerminal: Boolean(cieloProof),
      };

      return {
        tickets: tickets.map((item) => (item.id === id ? updated : item)),
        result: updated,
      };
    });
  }

  /**
   * Dá saída em vários tickets de uma vez (checkout em lote). Ids não
   * encontrados (ou já não mais ativos na lista mais fresca de alguma
   * tentativa) são ignorados silenciosamente: o usuário só seleciona tickets
   * que já via ativos na tela, então isso só aconteceria numa corrida rara
   * com outro dispositivo dando saída no mesmo veículo entre a seleção e o clique.
   */
  async finalizeTickets(
    ids: string[],
    pricingConfig: PricingConfigInput,
    paymentMethod: PaymentMethod | null
  ): Promise<Ticket[]> {
    const idSet = new Set(ids);
    const exitTime = new Date().toISOString();
    return this.withRetry((tickets) => {
      const finalized: Ticket[] = [];
      const nextTickets = tickets.map((ticket) => {
        if (!idSet.has(ticket.id) || ticket.status !== "active") return ticket;

        const breakdown = calculateTicketAmount(
          pricingConfig,
          ticket.vehicleType,
          ticket.entryTime,
          exitTime,
          ticket.billingMode ?? undefined
        );
        const updated: Ticket = {
          ...ticket,
          status: "closed",
          exitTime,
          amount: breakdown.totalAmount,
          billingMode: breakdown.billingMode,
          baseAmount: breakdown.baseAmount,
          additionalAmount: breakdown.additionalAmount,
          additionalUnits: breakdown.additionalUnits,
          paymentMethod,
          cieloAuthCode: null,
          cieloTransactionCode: null,
          // Finalização em lote nunca aciona a maquininha (ver comentário da classe).
          chargedViaCieloTerminal: false,
        };
        finalized.push(updated);
        return updated;
      });

      return { tickets: nextTickets, result: finalized };
    });
  }

  /**
   * Cancela uma entrada ainda ativa (cliente desistiu de estacionar) —
   * remove o ticket do array em vez de fechá-lo, então não sobra rastro em
   * histórico/relatórios (diferente de dar saída, que fecha com um valor).
   */
  async cancelEntry(id: string): Promise<void> {
    await this.withRetry((tickets) => {
      const ticket = tickets.find((item) => item.id === id);
      if (!ticket) {
        throw new Error("Ticket não encontrado");
      }
      if (ticket.status !== "active") {
        throw new Error("Só é possível cancelar um check-in ainda ativo.");
      }

      return { tickets: tickets.filter((item) => item.id !== id), result: undefined };
    });
  }
}
