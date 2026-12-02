export type BillingMode = "hourly" | "period";
export type AdditionalChargeUnit = "hour" | "minute";

export interface ParkingConfig {
  name: string;
  cnpj: string;
  // Endereço exibido no comprovante, abaixo do nome — opcional (string vazia
  // omite a linha, ver showAddressOnReceipt).
  address: string;
  // Modo de cobrança padrão sugerido ao dar entrada de um veículo novo
  // (EntradaScreen) — "hourly" cobra a 1ª hora + excedente por hora/fração ou
  // minuto; "period" cobra um período fechado (diária, turno etc.)
  // configurável, também com excedente ao ultrapassá-lo. Cada veículo pode
  // sobrescrever isso individualmente na entrada (Ticket.billingMode), então
  // os dois modelos podem coexistir no mesmo pátio — por isso as tarifas de
  // cada modelo (abaixo) são campos independentes, nunca compartilhados.
  billingMode: BillingMode;
  // Valor da "1ª hora" (modo hourly).
  carRate: number;
  motorcycleRate: number;
  // Valor do período fechado (modo period) — campo separado de carRate/
  // motorcycleRate pra não se sobrescreverem quando o operador configura os
  // dois modelos no mesmo pátio.
  carPeriodRate: number;
  motorcyclePeriodRate: number;
  // Duração (em minutos) do período fechado — só usada quando billingMode === "period".
  periodDurationMinutes: number;
  // Minutos de tolerância após o fim da base antes de começar a cobrar excedente.
  toleranceMinutes: number;
  // Valor cobrado por unidade excedente (hora/fração ou minuto, conforme additionalChargeUnit).
  carAdditionalRate: number;
  motorcycleAdditionalRate: number;
  additionalChargeUnit: AdditionalChargeUnit;
  footerMessage: string;
  // Controlam o que aparece no comprovante impresso (entrada/saída) — ver
  // buildEntryReceiptText/buildExitReceiptText em PrintService.
  showCnpjOnReceipt: boolean;
  showAddressOnReceipt: boolean;
  showBreakdownOnReceipt: boolean;
  // Usados só no Painel (anel de ocupação e card "Meta do mês") — 0 significa
  // "não configurado" e os widgets tratam isso como estado vazio, não erro.
  totalSpots: number;
  monthlyRevenueGoal: number;
}

export const DEFAULT_PARKING_CONFIG: ParkingConfig = {
  name: "Go Ticket Park Estacionamento",
  cnpj: "12.345.678/0001-90",
  address: "",
  billingMode: "period",
  carRate: 10,
  motorcycleRate: 6,
  carPeriodRate: 70,
  motorcyclePeriodRate: 40,
  periodDurationMinutes: 1440,
  toleranceMinutes: 15,
  carAdditionalRate: 10,
  motorcycleAdditionalRate: 6,
  additionalChargeUnit: "hour",
  footerMessage: "Obrigado pela preferência! Volte sempre.",
  showCnpjOnReceipt: true,
  showAddressOnReceipt: true,
  showBreakdownOnReceipt: true,
  totalSpots: 60,
  monthlyRevenueGoal: 25000,
};
