import { BillingMode, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { PeriodReport } from "@/domain/entities/Report";
import { Ticket, VehicleType } from "@/domain/entities/Ticket";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDateTime, formatDurationMinutes, formatPlate } from "@/shared/utils/formatters";

export type PrinterPaperWidth = "58mm" | "80mm";

const COLUMNS_BY_WIDTH: Record<PrinterPaperWidth, number> = {
  "58mm": 32,
  "80mm": 48,
};

/**
 * Subconjunto de comandos ESC/POS suportado pela maioria das impressoras
 * térmicas portáteis (Bluetooth/USB) do mercado. Serve de base para SDKs
 * nativos como react-native-thermal-receipt-printer/react-native-esc-pos-printer,
 * ou os SDKs de maquininhas com impressora embutida (Cielo LIO, Stone Ton,
 * Rede POS, PagBank Moderninha).
 */
export const ESC_POS = {
  INIT: "\x1B\x40",
  ALIGN_LEFT: "\x1B\x61\x00",
  ALIGN_CENTER: "\x1B\x61\x01",
  BOLD_ON: "\x1B\x45\x01",
  BOLD_OFF: "\x1B\x45\x00",
  FEED: "\x0A",
  CUT: "\x1D\x56\x01",
} as const;

export interface PrintResult {
  success: boolean;
  message: string;
}

/**
 * Porta que qualquer integração de hardware deve implementar para que o
 * PrintService consiga imprimir. Trocando a instância injetada no
 * construtor de PrintService é possível plugar um SDK nativo real sem
 * alterar o restante do app (domain/presentation permanecem intocados):
 *   - react-native-thermal-receipt-printer / react-native-esc-pos-printer para impressoras Bluetooth avulsas
 *   - SDK Cielo LIO, Stone Ton, Rede POS ou PagBank Moderninha para maquininhas com impressora embutida
 */
export interface IPrinterAdapter {
  isConnected(): Promise<boolean>;
  printRaw(payload: string): Promise<PrintResult>;
}

/** Adaptador padrão usado enquanto nenhum SDK nativo está integrado. */
export class MockPrinterAdapter implements IPrinterAdapter {
  async isConnected(): Promise<boolean> {
    return true;
  }

  async printRaw(payload: string): Promise<PrintResult> {
    console.log(`[PrintService:mock] Enviando comprovante para a impressora:\n${payload}`);
    return { success: true, message: "Comprovante enviado para a impressora (simulado)." };
  }
}

export interface EntryReceiptData {
  parking: ParkingConfig;
  ticket: Pick<Ticket, "plate" | "vehicleModel" | "vehicleType" | "entryTime">;
}

function vehicleTypeLabel(type: Ticket["vehicleType"]): string {
  return type === "car" ? "Carro" : "Moto";
}

function billingModeLabel(mode: BillingMode): string {
  return mode === "hourly" ? "Por Hora" : "Por Período";
}

function baseRateForVehicle(parking: Pick<ParkingConfig, "carRate" | "motorcycleRate">, vehicleType: VehicleType): number {
  return vehicleType === "car" ? parking.carRate : parking.motorcycleRate;
}

function centerLine(text: string, columns: number): string {
  if (text.length >= columns) return text.slice(0, columns);
  const padding = Math.floor((columns - text.length) / 2);
  return " ".repeat(padding) + text;
}

function row(label: string, value: string, columns: number): string {
  const line = `${label}${value}`;
  return line.length > columns ? line.slice(0, columns) : line;
}

function divider(columns: number): string {
  return "-".repeat(columns);
}

/**
 * Monta o corpo do comprovante de entrada em texto puro, já alinhado para
 * a largura de bobina informada (58mm ou 80mm). Reaproveitável tanto para
 * pré-visualização em tela quanto como payload para impressoras que
 * imprimem texto puro sem suporte a comandos ESC/POS de alinhamento.
 */
export function buildEntryReceiptText(data: EntryReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const columns = COLUMNS_BY_WIDTH[width];
  const { parking, ticket } = data;

  const lines = [
    centerLine(parking.name.toUpperCase(), columns),
    centerLine(`CNPJ ${parking.cnpj}`, columns),
    divider(columns),
    row("Entrada: ", formatDateTime(ticket.entryTime), columns),
    row("Placa:   ", formatPlate(ticket.plate), columns),
    row("Modelo:  ", ticket.vehicleModel ?? "-", columns),
    row("Tipo:    ", vehicleTypeLabel(ticket.vehicleType), columns),
    divider(columns),
    // O valor final só é conhecido na saída (depende da duração da
    // permanência), então aqui mostramos só o modelo contratado e a tarifa
    // base — o comprovante de saída (buildExitReceiptText) traz o total.
    row("Modelo:  ", billingModeLabel(parking.billingMode), columns),
    row("Base:    ", CURRENCY_FORMATTER.format(baseRateForVehicle(parking, ticket.vehicleType)), columns),
    divider(columns),
    centerLine(parking.footerMessage, columns),
  ];

  return lines.join("\n");
}

/**
 * Envolve o texto do comprovante nos comandos ESC/POS de inicialização,
 * alinhamento e corte de papel — payload pronto para ser enviado a uma
 * impressora térmica compatível.
 */
export function buildEntryReceiptEscPos(data: EntryReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const body = buildEntryReceiptText(data, width);

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, body, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
}

export interface ExitReceiptData {
  parking: Pick<ParkingConfig, "name" | "cnpj" | "footerMessage">;
  ticket: Pick<
    Ticket,
    "plate" | "vehicleModel" | "vehicleType" | "entryTime" | "exitTime" | "billingMode" | "baseAmount" | "additionalAmount" | "amount"
  >;
}

/**
 * Monta o comprovante de saída — só existe a partir da finalização do
 * ticket, quando a permanência total (e portanto o valor adicional, se
 * houver) já é conhecida. Mostra entrada, saída, modelo aplicado, valor
 * base, valor adicional (só quando > 0) e o total pago.
 */
export function buildExitReceiptText(data: ExitReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const columns = COLUMNS_BY_WIDTH[width];
  const { parking, ticket } = data;

  const billedMinutes =
    ticket.exitTime != null
      ? Math.max(0, Math.ceil((new Date(ticket.exitTime).getTime() - new Date(ticket.entryTime).getTime()) / 60000))
      : 0;

  const lines = [
    centerLine(parking.name.toUpperCase(), columns),
    centerLine(`CNPJ ${parking.cnpj}`, columns),
    centerLine("COMPROVANTE DE SAÍDA", columns),
    divider(columns),
    row("Placa:    ", formatPlate(ticket.plate), columns),
    row("Modelo:   ", ticket.vehicleModel ?? "-", columns),
    row("Tipo:     ", vehicleTypeLabel(ticket.vehicleType), columns),
    divider(columns),
    row("Entrada:  ", formatDateTime(ticket.entryTime), columns),
    row("Saída:    ", ticket.exitTime ? formatDateTime(ticket.exitTime) : "-", columns),
    row("Permanência: ", formatDurationMinutes(billedMinutes), columns),
    row("Modelo aplicado: ", ticket.billingMode ? billingModeLabel(ticket.billingMode) : "-", columns),
    divider(columns),
    row("Valor base: ", CURRENCY_FORMATTER.format(ticket.baseAmount ?? 0), columns),
    ...(ticket.additionalAmount && ticket.additionalAmount > 0
      ? [row("Valor adicional: ", CURRENCY_FORMATTER.format(ticket.additionalAmount), columns)]
      : []),
    divider(columns),
    row("Total pago: ", CURRENCY_FORMATTER.format(ticket.amount ?? 0), columns),
    divider(columns),
    centerLine(parking.footerMessage, columns),
  ];

  return lines.join("\n");
}

export function buildExitReceiptEscPos(data: ExitReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const body = buildExitReceiptText(data, width);

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, body, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
}

export interface PeriodReportReceiptData {
  parking: Pick<ParkingConfig, "name" | "cnpj" | "footerMessage">;
  report: PeriodReport;
  periodLabel: string;
}

/**
 * Monta o cupom consolidado de um período (usado pelo relatório de
 * Diário/Semanal/Mensal ou intervalo customizado), com o total de veículos
 * por tipo e o faturamento arrecadado.
 */
export function buildPeriodReportText(data: PeriodReportReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const columns = COLUMNS_BY_WIDTH[width];
  const { parking, report, periodLabel } = data;

  const lines = [
    centerLine(parking.name.toUpperCase(), columns),
    centerLine("RELATORIO CONSOLIDADO", columns),
    divider(columns),
    row("Período: ", periodLabel, columns),
    row("De:      ", formatDateTime(report.startDate), columns),
    row("Até:     ", formatDateTime(report.endDate), columns),
    divider(columns),
    row("Carros:  ", String(report.carCount), columns),
    row("Motos:   ", String(report.motorcycleCount), columns),
    row("Total:   ", String(report.vehiclesCount), columns),
    divider(columns),
    row("Faturado:", CURRENCY_FORMATTER.format(report.totalRevenue), columns),
    divider(columns),
    centerLine(parking.footerMessage, columns),
  ];

  return lines.join("\n");
}

export function buildPeriodReportEscPos(data: PeriodReportReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const body = buildPeriodReportText(data, width);

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, body, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
}

export class PrintService {
  constructor(private readonly adapter: IPrinterAdapter = new MockPrinterAdapter()) {}

  async printEntryReceipt(data: EntryReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    const payload = buildEntryReceiptEscPos(data, width);
    return this.adapter.printRaw(payload);
  }

  async printExitReceipt(data: ExitReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    const payload = buildExitReceiptEscPos(data, width);
    return this.adapter.printRaw(payload);
  }

  async printPeriodReport(data: PeriodReportReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    const payload = buildPeriodReportEscPos(data, width);
    return this.adapter.printRaw(payload);
  }
}
