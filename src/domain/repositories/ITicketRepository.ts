import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { NewTicketInput, Ticket } from "@/domain/entities/Ticket";

export interface ITicketRepository {
  getActiveTickets(): Promise<Ticket[]>;
  getAccumulatedRevenue(): Promise<number>;
  getTicketById(id: string): Promise<Ticket | null>;
  getTicketsClosedBetween(startDate: Date, endDate: Date): Promise<Ticket[]>;
  getClosedTickets(): Promise<Ticket[]>;
  registerEntry(input: NewTicketInput): Promise<Ticket>;
  finalizeTicket(id: string, rates: Pick<ParkingConfig, "carRate" | "motorcycleRate">): Promise<Ticket>;
}
