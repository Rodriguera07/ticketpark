import { BillingMode, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { VehicleType } from "@/domain/entities/Ticket";

export type PricingConfigInput = Pick<
  ParkingConfig,
  | "billingMode"
  | "carRate"
  | "motorcycleRate"
  | "carPeriodRate"
  | "motorcyclePeriodRate"
  | "periodDurationMinutes"
  | "toleranceMinutes"
  | "carAdditionalRate"
  | "motorcycleAdditionalRate"
  | "additionalChargeUnit"
>;

export interface PricingBreakdown {
  billingMode: ParkingConfig["billingMode"];
  baseAmount: number;
  additionalAmount: number;
  totalAmount: number;
  /** Duração total da permanência, em minutos — informativo para o comprovante. */
  billedMinutes: number;
  /** Quantidade de unidades excedentes cobradas (horas/frações ou minutos). */
  additionalUnits: number;
}

const HOURLY_BASE_DURATION_MINUTES = 60;

/**
 * Calcula o valor final de um ticket na saída. A tolerância só adia o
 * início da cobrança de excedente — uma vez ultrapassada, o excedente é
 * contado a partir do fim da base (a tolerância não é descontada dele),
 * arredondando para cima quando a unidade é "hour" (hora ou fração).
 */
export function calculateTicketAmount(
  config: PricingConfigInput,
  vehicleType: VehicleType,
  entryTime: string,
  exitTime: string,
  // Modo de cobrança escolhido na entrada deste veículo (Ticket.billingMode) —
  // sobrescreve config.billingMode para permitir "por hora" e "por período"
  // coexistindo no mesmo pátio. Undefined (tickets antigos, sem escolha
  // registrada) cai no padrão global.
  billingModeOverride?: BillingMode
): PricingBreakdown {
  const billingMode = billingModeOverride ?? config.billingMode;
  const baseDurationMinutes = billingMode === "hourly" ? HOURLY_BASE_DURATION_MINUTES : config.periodDurationMinutes;

  const elapsedMs = new Date(exitTime).getTime() - new Date(entryTime).getTime();
  const billedMinutes = Math.max(0, Math.ceil(elapsedMs / 60000));

  const excessMinutes = Math.max(0, billedMinutes - baseDurationMinutes);
  const additionalUnits =
    excessMinutes <= config.toleranceMinutes
      ? 0
      : config.additionalChargeUnit === "hour"
        ? Math.ceil(excessMinutes / 60)
        : excessMinutes;

  const baseAmount =
    billingMode === "hourly"
      ? vehicleType === "car"
        ? config.carRate
        : config.motorcycleRate
      : vehicleType === "car"
        ? config.carPeriodRate
        : config.motorcyclePeriodRate;
  const additionalRate = vehicleType === "car" ? config.carAdditionalRate : config.motorcycleAdditionalRate;
  const additionalAmount = additionalUnits * additionalRate;

  return {
    billingMode,
    baseAmount,
    additionalAmount,
    totalAmount: baseAmount + additionalAmount,
    billedMinutes,
    additionalUnits,
  };
}
