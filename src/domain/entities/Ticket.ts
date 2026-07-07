export type TicketStatus = "active" | "closed";
export type VehicleType = "car" | "motorcycle";

export interface Ticket {
  id: string;
  plate: string;
  vehicleModel?: string;
  vehicleType: VehicleType;
  spot?: string;
  entryTime: string;
  exitTime: string | null;
  status: TicketStatus;
  amount: number | null;
}

export interface DashboardOverview {
  tickets: Ticket[];
  vehiclesCount: number;
  accumulatedRevenue: number;
  todayRevenue: number;
  todayExitsCount: number;
  averageStayMinutes: number | null;
  lastExitAt: string | null;
}

export interface NewTicketInput {
  plate: string;
  vehicleModel?: string;
  vehicleType: VehicleType;
  spot?: string;
}
