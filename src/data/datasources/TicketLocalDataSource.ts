import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { ParkingConfig, getRateForVehicleType } from "@/domain/entities/ParkingConfig";
import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";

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
    };

    await this.saveAll([...tickets, ticket]);
    return ticket;
  }

  async finalizeTicket(id: string, rates: Pick<ParkingConfig, "carRate" | "motorcycleRate">): Promise<Ticket> {
    const tickets = await this.getAll();
    const ticket = tickets.find((item) => item.id === id);
    if (!ticket) {
      throw new Error("Ticket não encontrado");
    }

    ticket.status = "closed";
    ticket.exitTime = new Date().toISOString();
    ticket.amount = getRateForVehicleType(rates, ticket.vehicleType);

    await this.saveAll(tickets);
    return ticket;
  }
}
