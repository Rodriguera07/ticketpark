import { DashboardOverview, Ticket } from "@/domain/entities/Ticket";
import { ITicketRepository } from "@/domain/repositories/ITicketRepository";
import { endOfDay, startOfDay } from "@/shared/utils/formatters";

function enteredToday(ticket: Ticket, start: Date, end: Date): boolean {
  const entryTime = new Date(ticket.entryTime).getTime();
  return entryTime >= start.getTime() && entryTime <= end.getTime();
}

export class GetDashboardOverviewUseCase {
  constructor(private readonly ticketRepository: ITicketRepository) {}

  async execute(): Promise<DashboardOverview> {
    const now = new Date();
    const dayStart = startOfDay(now);
    const dayEnd = endOfDay(now);

    // Uma única busca no lugar de 3 chamadas independentes (ativos, receita
    // acumulada, fechados hoje) que cada uma reconsultava o histórico
    // inteiro por conta própria — aqui os três subconjuntos são derivados em
    // memória do mesmo fetch, com a mesma lógica que cada método fazia.
    const allTickets = await this.ticketRepository.getAllTickets();
    // Entradas mais recentes primeiro (o backend devolve na ordem de gravação,
    // ou seja, a última entrada ficava no fim da lista).
    const tickets = allTickets
      .filter((ticket) => ticket.status === "active")
      .sort((a, b) => new Date(b.entryTime).getTime() - new Date(a.entryTime).getTime());
    const accumulatedRevenue = allTickets.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0);
    const dayStartMs = dayStart.getTime();
    const dayEndMs = dayEnd.getTime();
    const closedToday = allTickets.filter((ticket) => {
      if (ticket.status !== "closed" || !ticket.exitTime) return false;
      const exitTime = new Date(ticket.exitTime).getTime();
      return exitTime >= dayStartMs && exitTime <= dayEndMs;
    });

    // Mesmo cálculo de closedToday, um dia antes — reaproveita o allTickets já
    // buscado (sem consulta extra ao repositório) só para dar contexto de
    // tendência ao faturamento de hoje no painel.
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStartMs = startOfDay(yesterday).getTime();
    const yesterdayEndMs = endOfDay(yesterday).getTime();
    const yesterdayRevenue = allTickets.reduce((sum, ticket) => {
      if (ticket.status !== "closed" || !ticket.exitTime) return sum;
      const exitTime = new Date(ticket.exitTime).getTime();
      if (exitTime < yesterdayStartMs || exitTime > yesterdayEndMs) return sum;
      return sum + (ticket.amount ?? 0);
    }, 0);

    // Entradas de hoje = veículos (ainda no pátio ou já finalizados) cujo
    // check-in caiu hoje — combina os dois conjuntos já buscados acima, sem
    // precisar de uma nova consulta ao repositório.
    const todayEntriesCount =
      tickets.filter((ticket) => enteredToday(ticket, dayStart, dayEnd)).length +
      closedToday.filter((ticket) => enteredToday(ticket, dayStart, dayEnd)).length;

    const todayRevenue = closedToday.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0);
    const lastExitAt = closedToday.reduce<string | null>((latest, ticket) => {
      if (!ticket.exitTime) return latest;
      if (!latest || new Date(ticket.exitTime) > new Date(latest)) return ticket.exitTime;
      return latest;
    }, null);
    const averageStayMinutes = closedToday.length
      ? closedToday.reduce((sum, ticket) => {
          const exit = ticket.exitTime ? new Date(ticket.exitTime).getTime() : Date.now();
          return sum + (exit - new Date(ticket.entryTime).getTime()) / 60000;
        }, 0) / closedToday.length
      : null;
    // getTicketsClosedBetween não garante ordem — ordena por saída mais
    // recente antes de mostrar no painel "Saídas recentes" do dashboard.
    const recentExits = [...closedToday]
      .sort((a, b) => new Date(b.exitTime as string).getTime() - new Date(a.exitTime as string).getTime())
      .slice(0, 5);

    return {
      tickets,
      vehiclesCount: tickets.length,
      accumulatedRevenue,
      todayRevenue,
      yesterdayRevenue,
      todayEntriesCount,
      todayExitsCount: closedToday.length,
      averageStayMinutes,
      lastExitAt,
      recentExits,
    };
  }
}
