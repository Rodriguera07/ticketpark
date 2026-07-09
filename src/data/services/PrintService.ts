import * as Print from "expo-print";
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
  /** Payload bruto (ex: comandos ESC/POS) — ponto de extensão para um SDK de impressora térmica real. */
  printRaw(payload: string): Promise<PrintResult>;
  /** Comprovante já renderizado como HTML estilizado (ticket com borda, negrito, centralizado). */
  printHtml(html: string): Promise<PrintResult>;
}

// Comandos ESC/POS que envolvem o corpo do comprovante (ver
// buildEntryReceiptEscPos/buildExitReceiptEscPos) — removidos aqui para
// renderizar como HTML, já que o navegador não entende bytes de controle.
// FEED ("\x0A", só uma quebra de linha) fica de fora de propósito: o corpo
// usa a mesma quebra de linha internamente (lines.join("\n")), então
// removê-la também apagaria a formatação inteira do comprovante — os FEEDs
// de verdade (só no fim do payload) somem com o .trim() abaixo.
const ESC_POS_CONTROL_CODES = new RegExp(
  [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, ESC_POS.ALIGN_CENTER, ESC_POS.BOLD_ON, ESC_POS.BOLD_OFF, ESC_POS.CUT]
    .map((code) => code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "g"
);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Envolve o texto puro do comprovante (já alinhado em colunas por
 * buildEntryReceiptText/buildExitReceiptText/buildPeriodReportText) num
 * cartão com cara de ticket: borda sólida arredondada, negrito e alto
 * contraste (preto sobre branco, à prova de dark mode do navegador),
 * centralizado na página. Compartilhado por WebPrintAdapter e
 * NativePrintAdapter para o comprovante impresso ser idêntico nas duas
 * plataformas.
 */
function renderReceiptHtml(bodyText: string): string {
  return (
    `<!DOCTYPE html><html><head><meta charset="utf-8" /><title>Comprovante</title><style>` +
    `@page { margin: 6mm; } ` +
    `* { box-sizing: border-box; } ` +
    `html, body { margin: 0; padding: 0; background: #ffffff; color-scheme: light; } ` +
    `body { display: flex; justify-content: center; padding: 10px; } ` +
    `.ticket { width: 100%; max-width: 340px; border: 2px solid #000000; border-radius: 10px; ` +
    `padding: 18px 16px; background: #ffffff; color: #000000; ` +
    `font-family: "Courier New", Courier, monospace; font-weight: 700; font-size: 14px; ` +
    `line-height: 1.6; white-space: pre-wrap; text-align: left; }` +
    `</style></head><body><div class="ticket">${escapeHtml(bodyText)}</div></body></html>`
  );
}

/**
 * Adaptador real para a versão web: em vez de comandos ESC/POS (que exigem
 * uma impressora térmica física conectada por Bluetooth/USB), abre o
 * diálogo de impressão nativo do navegador com o comprovante formatado —
 * imprime de verdade em qualquer impressora instalada no computador
 * (inclusive térmicas com driver Windows/macOS).
 */
export class WebPrintAdapter implements IPrinterAdapter {
  async isConnected(): Promise<boolean> {
    return typeof window !== "undefined" && typeof window.print === "function";
  }

  async printRaw(payload: string): Promise<PrintResult> {
    const text = payload.replace(ESC_POS_CONTROL_CODES, "").trim();
    return this.printHtml(renderReceiptHtml(text));
  }

  async printHtml(html: string): Promise<PrintResult> {
    if (typeof window === "undefined") {
      return { success: false, message: "Impressão não disponível neste ambiente." };
    }

    const printWindow = window.open("", "_blank", "width=380,height=600");
    if (!printWindow) {
      return {
        success: false,
        message: "Não foi possível abrir a janela de impressão. Verifique o bloqueador de pop-ups do navegador.",
      };
    }

    printWindow.document.write(html);
    printWindow.document.close();

    await new Promise<void>((resolve) => {
      let triggered = false;
      const triggerPrint = () => {
        if (triggered) return;
        triggered = true;
        printWindow.focus();
        printWindow.print();
        resolve();
      };
      if (printWindow.document.readyState === "complete") {
        triggerPrint();
      } else {
        printWindow.onload = triggerPrint;
        // Alguns navegadores não disparam onload de forma confiável para
        // documentos escritos via document.write — garante que o diálogo
        // de impressão sempre abra mesmo assim.
        setTimeout(triggerPrint, 300);
      }
    });

    printWindow.onafterprint = () => printWindow.close();

    return { success: true, message: "Comprovante enviado para impressão." };
  }
}

/**
 * Adaptador nativo (iOS/Android) via expo-print: abre o diálogo de
 * impressão/compartilhamento do próprio sistema (AirPrint no iOS, serviço
 * de impressão do Android) com o mesmo comprovante estilizado da web —
 * antes disso o app só simulava a impressão (console.log) fora da web.
 */
export class NativePrintAdapter implements IPrinterAdapter {
  async isConnected(): Promise<boolean> {
    return true;
  }

  async printRaw(payload: string): Promise<PrintResult> {
    const text = payload.replace(ESC_POS_CONTROL_CODES, "").trim();
    return this.printHtml(renderReceiptHtml(text));
  }

  async printHtml(html: string): Promise<PrintResult> {
    try {
      await Print.printAsync({ html });
      return { success: true, message: "Comprovante enviado para impressão." };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Não foi possível imprimir o comprovante agora.",
      };
    }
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
  constructor(private readonly adapter: IPrinterAdapter) {}

  async printEntryReceipt(data: EntryReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    const html = renderReceiptHtml(buildEntryReceiptText(data, width));
    return this.adapter.printHtml(html);
  }

  async printExitReceipt(data: ExitReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    const html = renderReceiptHtml(buildExitReceiptText(data, width));
    return this.adapter.printHtml(html);
  }

  async printPeriodReport(data: PeriodReportReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    const html = renderReceiptHtml(buildPeriodReportText(data, width));
    return this.adapter.printHtml(html);
  }
}
