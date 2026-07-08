import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";
import { calculateTicketAmount, PricingConfigInput } from "@/domain/entities/PricingCalculator";

const STORAGE_KEY = "@ticketpark:tickets";

export class TicketLocalDataSource {
  private async getAll(): Promise<Ticket[]> {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    return stored ? (JSON.parse(stored) as Ticket[]) : [];
  }

  private async saveAll(tickets: Ticket[]): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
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
      billingMode: null,
      baseAmount: null,
      additionalAmount: null,
    };

    await this.saveAll([...tickets, ticket]);
    return ticket;
  }

  async finalizeTicket(id: string, pricingConfig: PricingConfigInput): Promise<Ticket> {
    const tickets = await this.getAll();
    const ticket = tickets.find((item) => item.id === id);
    if (!ticket) {
      throw new Error("Ticket não encontrado");
    }

    const exitTime = new Date().toISOString();
    const breakdown = calculateTicketAmount(pricingConfig, ticket.vehicleType, ticket.entryTime, exitTime);

    ticket.status = "closed";
    ticket.exitTime = exitTime;
    ticket.amount = breakdown.totalAmount;
    ticket.billingMode = breakdown.billingMode;
    ticket.baseAmount = breakdown.baseAmount;
    ticket.additionalAmount = breakdown.additionalAmount;

    await this.saveAll(tickets);
    return ticket;
  }
}
