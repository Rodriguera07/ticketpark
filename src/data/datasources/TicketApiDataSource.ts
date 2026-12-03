import * as Crypto from "expo-crypto";
import { CieloPaymentProof, NewTicketInput, PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { calculateTicketAmount, PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { authHeaders } from "@/data/services/authToken";

interface ApiErrorBody {
  error?: string;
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

  private async getAll(): Promise<Ticket[]> {
    let response: Response;
    try {
      response = await fetch(
        `${this.requireBaseUrl()}/api/tickets?accountId=${encodeURIComponent(this.accountId)}`,
        { headers: await authHeaders() }
      );
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as ({ tickets: Ticket[] } & ApiErrorBody) | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível carregar os veículos agora.");
    }
    return data?.tickets ?? [];
  }

  private async saveAll(tickets: Ticket[]): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.requireBaseUrl()}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ accountId: this.accountId, tickets }),
      });
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as ApiErrorBody | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível salvar os veículos agora.");
    }
  }

  async getAllTickets(): Promise<Ticket[]> {
    return this.getAll();
  }

  async getActiveTickets(): Promise<Ticket[]> {
    const tickets = await this.getAll();
    return tickets.filter((ticket) => ticket.status === "active");
  }

  async getTicketById(id: string): Promise<Ticket | null> {
    const tickets = await this.getAll();
    return tickets.find((ticket) => ticket.id === id) ?? null;
  }

  async getAccumulatedRevenue(): Promise<number> {
    const tickets = await this.getAll();
    return tickets.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0);
  }

  async getTicketsClosedBetween(startDate: Date, endDate: Date): Promise<Ticket[]> {
    const tickets = await this.getAll();
    const start = startDate.getTime();
    const end = endDate.getTime();

    return tickets.filter((ticket) => {
      if (ticket.status !== "closed" || !ticket.exitTime) return false;
      const exitTime = new Date(ticket.exitTime).getTime();
      return exitTime >= start && exitTime <= end;
    });
  }

  async getClosedTickets(): Promise<Ticket[]> {
    const tickets = await this.getAll();
    return tickets
      .filter((ticket) => ticket.status === "closed" && ticket.exitTime)
      .sort((a, b) => new Date(b.exitTime as string).getTime() - new Date(a.exitTime as string).getTime());
  }

  async registerEntry(input: NewTicketInput): Promise<Ticket> {
    const tickets = await this.getAll();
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
    };

    await this.saveAll([...tickets, ticket]);
    return ticket;
  }

  async finalizeTicket(
    id: string,
    pricingConfig: PricingConfigInput,
    paymentMethod: PaymentMethod | null,
    exitTime: string = new Date().toISOString(),
    cieloProof?: CieloPaymentProof
  ): Promise<Ticket> {
    const tickets = await this.getAll();
    const ticket = tickets.find((item) => item.id === id);
    if (!ticket) {
      throw new Error("Ticket não encontrado");
    }
    // Mesma checagem que finalizeTickets (lote) já fazia — sem ela, finalizar duas vezes
    // o mesmo id (dois dispositivos, ou um retry depois de uma resposta perdida de rede)
    // recalcularia o valor por cima de um ticket que já tinha saído, mascarando o que
    // realmente foi cobrado.
    if (ticket.status !== "active") {
      throw new Error("Este veículo já teve a saída registrada.");
    }

    const breakdown = calculateTicketAmount(
      pricingConfig,
      ticket.vehicleType,
      ticket.entryTime,
      exitTime,
      ticket.billingMode ?? undefined
    );

    ticket.status = "closed";
    ticket.exitTime = exitTime;
    ticket.amount = breakdown.totalAmount;
    ticket.billingMode = breakdown.billingMode;
    ticket.baseAmount = breakdown.baseAmount;
    ticket.additionalAmount = breakdown.additionalAmount;
    ticket.additionalUnits = breakdown.additionalUnits;
    ticket.paymentMethod = paymentMethod;
    ticket.cieloAuthCode = cieloProof?.authCode ?? null;
    ticket.cieloTransactionCode = cieloProof?.transactionCode ?? null;

    await this.saveAll(tickets);
    return ticket;
  }

  /**
   * Dá saída em vários tickets de uma vez (checkout em lote) com uma única
   * leitura e uma única gravação — chamar finalizeTicket em loop faria N
   * ida-e-voltas e, pior, cada POST reescreve o array inteiro, então
   * finalizações em paralelo se pisariam (a última sobrescreveria as
   * anteriores). Ids não encontrados são ignorados silenciosamente: o
   * usuário só seleciona tickets que já via ativos na tela, então isso só
   * aconteceria numa corrida rara com outro dispositivo dando saída no
   * mesmo veículo entre a seleção e o clique.
   */
  async finalizeTickets(
    ids: string[],
    pricingConfig: PricingConfigInput,
    paymentMethod: PaymentMethod | null
  ): Promise<Ticket[]> {
    const tickets = await this.getAll();
    const idSet = new Set(ids);
    const exitTime = new Date().toISOString();
    const finalized: Ticket[] = [];

    for (const ticket of tickets) {
      if (!idSet.has(ticket.id) || ticket.status !== "active") continue;

      const breakdown = calculateTicketAmount(
        pricingConfig,
        ticket.vehicleType,
        ticket.entryTime,
        exitTime,
        ticket.billingMode ?? undefined
      );
      ticket.status = "closed";
      ticket.exitTime = exitTime;
      ticket.amount = breakdown.totalAmount;
      ticket.billingMode = breakdown.billingMode;
      ticket.baseAmount = breakdown.baseAmount;
      ticket.additionalAmount = breakdown.additionalAmount;
      ticket.additionalUnits = breakdown.additionalUnits;
      ticket.paymentMethod = paymentMethod;
      ticket.cieloAuthCode = null;
      ticket.cieloTransactionCode = null;
      finalized.push(ticket);
    }

    await this.saveAll(tickets);
    return finalized;
  }

  /**
   * Cancela uma entrada ainda ativa (cliente desistiu de estacionar) —
   * remove o ticket do array em vez de fechá-lo, então não sobra rastro em
   * histórico/relatórios (diferente de dar saída, que fecha com um valor).
   */
  async cancelEntry(id: string): Promise<void> {
    const tickets = await this.getAll();
    const ticket = tickets.find((item) => item.id === id);
    if (!ticket) {
      throw new Error("Ticket não encontrado");
    }
    if (ticket.status !== "active") {
      throw new Error("Só é possível cancelar um check-in ainda ativo.");
    }

    await this.saveAll(tickets.filter((item) => item.id !== id));
  }
}
