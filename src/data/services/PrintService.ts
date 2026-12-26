import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { printCieloSmartReceiptNative } from "@/data/services/CieloSmartTerminalService";
import { BillingMode, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { PeriodReport } from "@/domain/entities/Report";
import { Reservation } from "@/domain/entities/Reservation";
import { Ticket, VehicleType } from "@/domain/entities/Ticket";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { PAYMENT_METHOD_LABEL } from "@/shared/constants/paymentMethods";
import {
  dateOnlyToDate,
  formatDateTime,
  formatDurationMinutes,
  formatPlate,
  vehicleTypeLabel,
} from "@/shared/utils/formatters";

export type PrinterPaperWidth = "58mm" | "80mm";

const COLUMNS_BY_WIDTH: Record<PrinterPaperWidth, number> = {
  "58mm": 32,
  "80mm": 48,
};

// Comprovantes de entrada/reserva/saída usam menos colunas que os relatórios: a
// impressora da maquininha Cielo quebra a linha com ~25 caracteres no tamanho de
// texto usado, então 24 garante que nada quebre (divisórias, CNPJ, datas) e o
// comprovante fique curto e centralizado. Os relatórios seguem com COLUMNS_BY_WIDTH.
const RECEIPT_COLUMNS_BY_WIDTH: Record<PrinterPaperWidth, number> = {
  "58mm": 24,
  "80mm": 40,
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
  printRaw(payload: string, width?: PrinterPaperWidth, columns?: number): Promise<PrintResult>;
  /** Comprovante já renderizado como HTML estilizado (ticket com borda, negrito, centralizado). */
  printHtml(html: string): Promise<PrintResult>;
  /**
   * Texto puro do comprovante (mesmo body de buildEntryReceiptText/
   * buildExitReceiptText/etc.), antes de qualquer formatação — ponto de
   * entrada usado por PrintService.print*Receipt. Adaptadores que só sabem
   * imprimir HTML (Web/Native) o envolvem com renderReceiptHtml() aqui
   * dentro — `width`/`columns` precisam ser os MESMOS usados pra montar
   * `text` (ver RECEIPT_COLUMNS_BY_WIDTH vs COLUMNS_BY_WIDTH — nem todo
   * comprovante usa o mesmo nº de colunas pra uma dada largura de bobina),
   * senão o HTML gerado não bate com o texto e a centralização quebra;
   * adaptadores que falam a API nativa da maquininha (ex:
   * CieloSmartPrintAdapter) mandam o texto direto, sem HTML, e ignoram os dois.
   */
  printReceipt(text: string, width?: PrinterPaperWidth, columns?: number): Promise<PrintResult>;
  /**
   * Gera um PDF de verdade a partir do HTML do comprovante. No nativo isso é
   * um arquivo real (expo-print + expo-sharing); no web o Expo Print não
   * suporta printToFileAsync, então o adaptador web reaproveita o mesmo
   * diálogo de impressão do navegador (onde "Salvar como PDF" já é uma opção
   * nativa do próprio SO) — ver WebPrintAdapter.exportPdf.
   */
  exportPdf(html: string): Promise<PrintResult>;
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

// Largura imprimível aproximada da bobina (descontando a borda que a cabeça
// de impressão não alcança) — usada só pra calcular um font-size que faça o
// texto caber direitinho na bobina física informada em @page.size, sem
// sobrar nem faltar. Courier New (e monoespaçadas em geral) têm cada
// caractere com ~0.6 da largura do tamanho da fonte.
const PRINTABLE_WIDTH_MM: Record<PrinterPaperWidth, number> = {
  "58mm": 48,
  "80mm": 72,
};
const MONO_CHAR_WIDTH_RATIO = 0.6;

function receiptFontSizeMm(width: PrinterPaperWidth, columns: number): number {
  return PRINTABLE_WIDTH_MM[width] / columns / MONO_CHAR_WIDTH_RATIO;
}

/**
 * Envolve o texto puro do comprovante (já alinhado em `columns` colunas por
 * buildEntryReceiptText/buildExitReceiptText/buildPeriodReportText — que não
 * necessariamente é o mesmo nº de colunas pra toda bobina de `width`, ver
 * RECEIPT_COLUMNS_BY_WIDTH vs COLUMNS_BY_WIDTH) em negrito e alto contraste
 * (preto sobre branco, à prova de dark mode do navegador), centralizado na
 * página — sem moldura ao redor: numa impressora térmica de verdade o papel
 * já é a borda, uma caixa desenhada só desperdiça bobina e sai cortada nas
 * laterais em impressoras de 58mm. Compartilhado por WebPrintAdapter e
 * NativePrintAdapter para o comprovante impresso ser idêntico nas duas
 * plataformas.
 *
 * `columns` tem que ser EXATAMENTE o mesmo nº usado pra montar `bodyText` —
 * as linhas de cabeçalho (nome/endereço/CNPJ) chegam aqui já com espaços à
 * esquerda calculados por centerLine() pra centralizar dentro de `columns`
 * caracteres; isso só fica visualmente centralizado se o container também
 * tiver exatamente `columns` caracteres de largura (`${columns}ch`, a
 * largura de um caractere na fonte monoespaçada atual — não um px fixo que
 * não bate com nenhuma largura real de bobina). Declarar `@page { size }`
 * com a largura física da bobina evita o motor de impressão do
 * Android/iOS/navegador cair pro tamanho de página padrão (A4/Letter) e
 * imprimir um comprovante bem maior que a bobina térmica real.
 */
function renderReceiptHtml(bodyText: string, width: PrinterPaperWidth, columns: number): string {
  const fontSizeMm = receiptFontSizeMm(width, columns);

  return (
    `<!DOCTYPE html><html><head><meta charset="utf-8" /><title>Comprovante</title><style>` +
    `@page { size: ${width} auto; margin: 2mm; } ` +
    `* { box-sizing: border-box; } ` +
    `html, body { margin: 0; padding: 0; background: #ffffff; color-scheme: light; } ` +
    `body { display: flex; justify-content: center; } ` +
    `.ticket { width: ${columns}ch; max-width: ${columns}ch; ` +
    `background: #ffffff; color: #000000; ` +
    `font-family: "Courier New", Courier, monospace; font-weight: 700; font-size: ${fontSizeMm}mm; ` +
    `line-height: 1.25; white-space: pre-wrap; text-align: left; }` +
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

  async printRaw(
    payload: string,
    width: PrinterPaperWidth = "58mm",
    columns: number = COLUMNS_BY_WIDTH[width]
  ): Promise<PrintResult> {
    const text = payload.replace(ESC_POS_CONTROL_CODES, "").trim();
    return this.printReceipt(text, width, columns);
  }

  async printReceipt(
    text: string,
    width: PrinterPaperWidth = "58mm",
    columns: number = COLUMNS_BY_WIDTH[width]
  ): Promise<PrintResult> {
    return this.printHtml(renderReceiptHtml(text, width, columns));
  }

  async printHtml(html: string): Promise<PrintResult> {
    if (typeof window === "undefined") {
      return { success: false, message: "Impressão não disponível neste ambiente." };
    }

    const printWindow = window.open("", "_blank", "width=380,height=600");
    // Pop-up bloqueado: imprime por um quadro invisível na própria página.
    if (!printWindow) return this.printViaFrame(html);

    printWindow.document.write(html);
    printWindow.document.close();
    // Antes do print(): ele trava até fechar o diálogo, então registrar depois
    // perdia o evento e as janelas ficavam acumuladas abertas.
    printWindow.onafterprint = () => printWindow.close();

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

    return { success: true, message: "Comprovante enviado para impressão." };
  }

  private printViaFrame(html: string): Promise<PrintResult> {
    return new Promise((resolve) => {
      const frame = document.createElement("iframe");
      frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
      frame.onload = () => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
          resolve({ success: true, message: "Comprovante enviado para impressão." });
        } catch {
          resolve({ success: false, message: "Não foi possível imprimir. Verifique o bloqueador de pop-ups do navegador." });
        }
        setTimeout(() => frame.remove(), 60000);
      };
      frame.srcdoc = html;
      document.body.appendChild(frame);
    });
  }

  // O Expo Print não expõe printToFileAsync no web — não existe geração de
  // PDF client-side sem uma lib extra de renderização. A alternativa honesta
  // é reaproveitar o mesmo diálogo de impressão do navegador, onde "Salvar
  // como PDF" já é uma opção nativa do próprio SO; a tela mostra um aviso
  // diferente nesse caso (ver RelatoriosScreen.tsx).
  async exportPdf(html: string): Promise<PrintResult> {
    return this.printHtml(html);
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

  async printRaw(
    payload: string,
    width: PrinterPaperWidth = "58mm",
    columns: number = COLUMNS_BY_WIDTH[width]
  ): Promise<PrintResult> {
    const text = payload.replace(ESC_POS_CONTROL_CODES, "").trim();
    return this.printReceipt(text, width, columns);
  }

  async printReceipt(
    text: string,
    width: PrinterPaperWidth = "58mm",
    columns: number = COLUMNS_BY_WIDTH[width]
  ): Promise<PrintResult> {
    return this.printHtml(renderReceiptHtml(text, width, columns));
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

  async exportPdf(html: string): Promise<PrintResult> {
    try {
      const { uri } = await Print.printToFileAsync({ html });
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        return { success: false, message: "Compartilhamento não disponível neste aparelho." };
      }
      await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
      return { success: true, message: "PDF gerado com sucesso." };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Não foi possível gerar o PDF agora.",
      };
    }
  }
}

/**
 * Adaptador para maquininhas Cielo Smart (L300, N950, DX8000, L400): manda
 * o comprovante direto pra impressora térmica embutida via o SDK nativo
 * oficial da Cielo (printCieloSmartReceiptNative, CieloSmartTerminalService.ts
 * — cielo.sdk.printer.PrinterManager, não mais o deep-link `lio://print`) —
 * não abre nenhum diálogo, imprime na hora, e só reporta sucesso quando a
 * maquininha confirma de verdade. Delega pro `fallback` (Web/NativePrintAdapter)
 * sempre que o app não está rodando numa maquininha Cielo (celular/tablet
 * comum) ou se a impressão nativa falhar por qualquer motivo (sem papel,
 * serviço indisponível), pra não deixar o operador sem comprovante nenhum —
 * mas repassa a mensagem real de erro quando ela existe (ex: "sem papel"),
 * em vez de mascarar tudo como sucesso do fallback silenciosamente.
 */
export class CieloSmartPrintAdapter implements IPrinterAdapter {
  constructor(private readonly fallback: IPrinterAdapter) {}

  isConnected(): Promise<boolean> {
    return this.fallback.isConnected();
  }

  printRaw(payload: string, width: PrinterPaperWidth = "58mm", columns?: number): Promise<PrintResult> {
    return this.fallback.printRaw(payload, width, columns);
  }

  printHtml(html: string): Promise<PrintResult> {
    return this.fallback.printHtml(html);
  }

  async printReceipt(text: string, width: PrinterPaperWidth = "58mm", columns?: number): Promise<PrintResult> {
    const result = await printCieloSmartReceiptNative(text);
    if (result.success) return result;

    return this.fallback.printReceipt(text, width, columns);
  }

  exportPdf(html: string): Promise<PrintResult> {
    return this.fallback.exportPdf(html);
  }
}

/**
 * Monta o PrintService padrão do app: Web usa o diálogo de impressão do
 * navegador, Android tenta a impressora térmica da maquininha Cielo Smart
 * primeiro (com fallback silencioso pro diálogo do sistema em aparelhos
 * comuns), iOS vai direto pro diálogo do sistema (AirPrint) — não existe
 * integração Cielo Smart em iOS.
 */
export function createPrintService(): PrintService {
  if (Platform.OS === "web") return new PrintService(new WebPrintAdapter());

  const nativeAdapter = new NativePrintAdapter();
  const adapter = Platform.OS === "android" ? new CieloSmartPrintAdapter(nativeAdapter) : nativeAdapter;
  return new PrintService(adapter);
}

export interface EntryReceiptData {
  parking: ParkingConfig;
  ticket: Pick<Ticket, "plate" | "vehicleModel" | "vehicleType" | "entryTime" | "billingMode">;
}

function billingModeLabel(mode: BillingMode): string {
  return mode === "hourly" ? "Por Hora" : "Por Período";
}

// billingMode aqui é o escolhido para ESTE veículo na entrada (Ticket.billingMode)
// — cai no padrão do pátio (parking.billingMode) só pra tickets antigos, sem essa
// escolha registrada.
function baseRateForVehicle(
  parking: Pick<ParkingConfig, "billingMode" | "carRate" | "motorcycleRate" | "carPeriodRate" | "motorcyclePeriodRate">,
  vehicleType: VehicleType,
  billingMode: BillingMode | null
): number {
  const mode = billingMode ?? parking.billingMode;
  if (mode === "hourly") {
    return vehicleType === "car" ? parking.carRate : parking.motorcycleRate;
  }
  return vehicleType === "car" ? parking.carPeriodRate : parking.motorcyclePeriodRate;
}

/**
 * Centraliza uma linha na largura da bobina. Texto mais longo que `columns`
 * (nome do estabelecimento, endereço, mensagem de rodapé — todos campos
 * livres configurados em Ajustes) quebra em várias linhas por palavra em vez
 * de ser cortado no meio: antes um rodapé longo saía truncado, faltando o
 * fim da frase.
 */
function centerLine(text: string, columns: number): string {
  if (text.length <= columns) {
    const padding = Math.floor((columns - text.length) / 2);
    return " ".repeat(padding) + text;
  }

  const words = text.split(/\s+/).filter(Boolean);
  const wrapped: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > columns) {
      if (current) wrapped.push(current);
      current = word.length > columns ? word.slice(0, columns) : word;
    } else {
      current = candidate;
    }
  }
  if (current) wrapped.push(current);

  return wrapped.map((line) => centerLine(line, columns)).join("\n");
}

function row(label: string, value: string, columns: number): string {
  const line = `${label}${value}`;
  return line.length > columns ? line.slice(0, columns) : line;
}

function divider(columns: number): string {
  return "-".repeat(columns);
}

/** Rótulo à esquerda e valor à direita; se não couber, o valor desce alinhado à direita. */
function rowAligned(label: string, value: string, columns: number): string {
  const right = value.trim();
  const gap = columns - label.length - right.length;
  if (gap >= 1) return `${label}${" ".repeat(gap)}${right}`;
  const clipped = right.length > columns ? right.slice(0, columns) : right;
  return `${label}\n${" ".repeat(columns - clipped.length)}${clipped}`;
}

/**
 * Rótulo da forma de pagamento já distinguindo cobrança confirmada na
 * maquininha Cielo Smart de pagamento combinado por fora do app — os dois
 * casos gravam o mesmo `paymentMethod`, só `chargedViaCieloTerminal` muda
 * (ver Ticket.ts). Sem essa distinção no texto, um comprovante/relatório não
 * dava nenhuma trilha de auditoria real entre os dois.
 */
export function paymentMethodDisplay(method: Ticket["paymentMethod"], chargedViaCieloTerminal: boolean): string {
  if (!method) return "-";
  const label = PAYMENT_METHOD_LABEL[method];
  if (chargedViaCieloTerminal) return `${label} (maquininha Cielo)`;
  if (method === "cash") return label;
  return `${label} (cobrado por fora)`;
}

/** dd/MM/aa HH:mm — mais curto que formatDateTime, cabe em 24 colunas ao lado do rótulo. */
function shortDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(-2)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Cabeçalho compacto: nome, endereço e CNPJ centralizados, divisória, título, divisória. */
function buildReceiptHeader(
  parking: { name: string; cnpj: string; address?: string; showAddressOnReceipt?: boolean; showCnpjOnReceipt?: boolean },
  title: string,
  columns: number
): string[] {
  return [
    centerLine(parking.name.toUpperCase(), columns),
    ...(parking.showAddressOnReceipt && parking.address ? [centerLine(parking.address, columns)] : []),
    ...(parking.showCnpjOnReceipt ? [centerLine(`CNPJ ${parking.cnpj}`, columns)] : []),
    divider(columns),
    centerLine(title, columns),
    divider(columns),
  ];
}

/**
 * Monta o corpo do comprovante de entrada em texto puro, já alinhado para
 * a largura de bobina informada (58mm ou 80mm). Reaproveitável tanto para
 * pré-visualização em tela quanto como payload para impressoras que
 * imprimem texto puro sem suporte a comandos ESC/POS de alinhamento.
 */
export function buildEntryReceiptText(data: EntryReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const columns = RECEIPT_COLUMNS_BY_WIDTH[width];
  const { parking, ticket } = data;

  const lines = [
    ...buildReceiptHeader(parking, "COMPROVANTE DE ENTRADA", columns),
    rowAligned("Entrada", shortDateTime(ticket.entryTime), columns),
    rowAligned("Placa", formatPlate(ticket.plate), columns),
    ...(ticket.vehicleModel?.trim() ? [rowAligned("Modelo", ticket.vehicleModel.trim(), columns)] : []),
    rowAligned("Tipo", vehicleTypeLabel(ticket.vehicleType), columns),
    rowAligned("Cobrança", billingModeLabel(ticket.billingMode ?? parking.billingMode), columns),
    // O valor final só é conhecido na saída; aqui mostramos a tarifa base contratada.
    rowAligned(
      ticket.billingMode === "period" || (!ticket.billingMode && parking.billingMode === "period")
        ? "Tarifa/período"
        : "Tarifa/hora",
      CURRENCY_FORMATTER.format(baseRateForVehicle(parking, ticket.vehicleType, ticket.billingMode)),
      columns
    ),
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

export interface ReservationReceiptData {
  parking: Pick<ParkingConfig, "name" | "cnpj" | "address" | "footerMessage" | "showCnpjOnReceipt" | "showAddressOnReceipt">;
  reservation: Pick<Reservation, "plate" | "vehicleModel" | "vehicleType" | "scheduledDate" | "createdAt">;
}

/**
 * Comprovante da reserva em si (sem valor/entrada, que só existem depois
 * que o check-in automático acontece) — serve só como registro impresso de
 * que a vaga foi agendada, pra apresentar na chegada se o operador pedir.
 */
export function buildReservationReceiptText(data: ReservationReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const columns = RECEIPT_COLUMNS_BY_WIDTH[width];
  const { parking, reservation } = data;

  const lines = [
    ...buildReceiptHeader(parking, "COMPROVANTE DE RESERVA", columns),
    rowAligned("Para", dateOnlyToDate(reservation.scheduledDate).toLocaleDateString("pt-BR"), columns),
    rowAligned("Placa", formatPlate(reservation.plate), columns),
    ...(reservation.vehicleModel?.trim() ? [rowAligned("Modelo", reservation.vehicleModel.trim(), columns)] : []),
    rowAligned("Tipo", vehicleTypeLabel(reservation.vehicleType), columns),
    rowAligned("Feito em", shortDateTime(reservation.createdAt), columns),
    divider(columns),
    centerLine("Apresente na chegada.", columns),
    centerLine(parking.footerMessage, columns),
  ];

  return lines.join("\n");
}

export function buildReservationReceiptEscPos(data: ReservationReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const body = buildReservationReceiptText(data, width);

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, body, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
}

export interface ExitReceiptData {
  parking: Pick<
    ParkingConfig,
    | "name"
    | "cnpj"
    | "address"
    | "footerMessage"
    | "showCnpjOnReceipt"
    | "showAddressOnReceipt"
    | "showBreakdownOnReceipt"
    | "carAdditionalRate"
    | "motorcycleAdditionalRate"
    | "additionalChargeUnit"
  >;
  ticket: Pick<
    Ticket,
    | "plate"
    | "vehicleModel"
    | "vehicleType"
    | "entryTime"
    | "exitTime"
    | "billingMode"
    | "baseAmount"
    | "additionalAmount"
    | "additionalUnits"
    | "amount"
    | "paymentMethod"
    | "chargedViaCieloTerminal"
  >;
}

/**
 * Detalhamento do valor na saída. No modo por hora mostra as horas cobradas
 * (1ª hora + excedente) e o excedente como "N h x R$ valor"; no modo por
 * período mostra base + adicional. A quantidade de unidades vem direto de
 * `ticket.additionalUnits` (gravado no momento da saída, ver PricingCalculator
 * e Ticket.additionalUnits) — NÃO é mais recalculada dividindo additionalAmount
 * pela tarifa atual, porque isso podia (a) falhar por imprecisão de ponto
 * flutuante mesmo sem nada ter mudado, ou (b) mostrar a quantidade errada numa
 * reimpressão depois que a tarifa fosse editada em Ajustes. A tarifa exibida
 * na linha "N x R$valor" também vem de volta (additional/units), não da
 * config atual, pelo mesmo motivo — sempre bate com o que foi cobrado de
 * verdade, mesmo que a tarifa tenha mudado desde então.
 */
function buildExitBreakdownLines(
  parking: Pick<ParkingConfig, "additionalChargeUnit">,
  ticket: Pick<Ticket, "billingMode" | "baseAmount" | "additionalAmount" | "additionalUnits">,
  columns: number
): string[] {
  const isHourly = ticket.billingMode === "hourly";
  const base = ticket.baseAmount ?? 0;
  const additional = ticket.additionalAmount ?? 0;
  const units = ticket.additionalUnits && ticket.additionalUnits > 0 ? ticket.additionalUnits : null;
  const rate = units !== null && additional > 0 ? additional / units : 0;
  const perHour = parking.additionalChargeUnit === "hour";
  const unitLabel = perHour ? "h" : "min";

  const lines: string[] = [];
  if (isHourly && (additional === 0 || (units !== null && perHour))) {
    lines.push(rowAligned("Horas cobradas", `${1 + (units ?? 0)} h`, columns));
  }
  lines.push(rowAligned(isHourly ? "1ª hora" : "Valor base", CURRENCY_FORMATTER.format(base), columns));
  if (additional > 0) {
    lines.push(
      rowAligned(units !== null ? `Adic. ${units} ${unitLabel}` : "Adicional", CURRENCY_FORMATTER.format(additional), columns)
    );
    if (units !== null) {
      lines.push(centerLine(`${units} x ${CURRENCY_FORMATTER.format(rate)} por ${perHour ? "hora" : "min"}`, columns));
    }
  }
  return lines;
}

/**
 * Monta o comprovante de saída — só existe a partir da finalização do
 * ticket, quando a permanência total (e portanto o valor adicional, se
 * houver) já é conhecida. Mostra entrada, saída, modelo aplicado, valor
 * base, valor adicional (só quando > 0) e o total pago.
 */
export function buildExitReceiptText(data: ExitReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const columns = RECEIPT_COLUMNS_BY_WIDTH[width];
  const { parking, ticket } = data;

  const billedMinutes =
    ticket.exitTime != null
      ? Math.max(0, Math.ceil((new Date(ticket.exitTime).getTime() - new Date(ticket.entryTime).getTime()) / 60000))
      : 0;

  const lines = [
    ...buildReceiptHeader(parking, "COMPROVANTE DE SAÍDA", columns),
    rowAligned("Placa", formatPlate(ticket.plate), columns),
    ...(ticket.vehicleModel?.trim() ? [rowAligned("Modelo", ticket.vehicleModel.trim(), columns)] : []),
    rowAligned("Entrada", shortDateTime(ticket.entryTime), columns),
    rowAligned("Saída", ticket.exitTime ? shortDateTime(ticket.exitTime) : "-", columns),
    rowAligned("Permanência", formatDurationMinutes(billedMinutes), columns),
    ...(parking.showBreakdownOnReceipt ? buildExitBreakdownLines(parking, ticket, columns) : []),
    divider(columns),
    rowAligned("TOTAL", CURRENCY_FORMATTER.format(ticket.amount ?? 0), columns),
    ...(ticket.paymentMethod
      ? [rowAligned("Pagamento", paymentMethodDisplay(ticket.paymentMethod, ticket.chargedViaCieloTerminal), columns)]
      : []),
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

export interface PeriodReportPrintOptions {
  includeSummary?: boolean;
  includeByVehicleType?: boolean;
  includeByPaymentMethod?: boolean;
  includeDailyRevenue?: boolean;
  /** Default false — a lista detalhada só entra quando o usuário marca o checkbox. */
  includeExitsDetail?: boolean;
}

/** Linha rotulada + valor à direita + barra de blocos proporcional ao maior valor do grupo. */
function barLine(label: string, amount: number, maxAmount: number, columns: number): string {
  const valueText = CURRENCY_FORMATTER.format(amount).replace("R$", "").trim();
  const head = `${label} ${valueText}`.padEnd(14).slice(0, 14);
  const barWidth = Math.max(0, columns - head.length);
  const filled = maxAmount > 0 ? Math.round((amount / maxAmount) * barWidth) : 0;
  return `${head}${"█".repeat(filled)}`;
}

/**
 * Monta o cupom consolidado de um período (usado pelo relatório de
 * Diário/Semanal/Mensal ou intervalo customizado): resumo financeiro
 * (com mediana/média), quebra por tipo de veículo e forma de pagamento,
 * gráfico de faturamento por dia, alerta de outlier (quando houver) e,
 * opcionalmente, a lista detalhada de saídas do período.
 */
export function buildPeriodReportText(
  data: PeriodReportReceiptData,
  width: PrinterPaperWidth = "58mm",
  options: PeriodReportPrintOptions = {}
): string {
  const columns = COLUMNS_BY_WIDTH[width];
  const { parking, report, periodLabel } = data;
  const {
    includeSummary = true,
    includeByVehicleType = true,
    includeByPaymentMethod = true,
    includeDailyRevenue = true,
    includeExitsDetail = false,
  } = options;

  const maxDailyRevenue = report.dailyRevenue.reduce((max, day) => Math.max(max, day.revenue), 0);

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

    ...(includeSummary
      ? [
          divider(columns),
          centerLine("RESUMO", columns),
          row("Ticket mediano: ", CURRENCY_FORMATTER.format(report.medianTicketAmount), columns),
          row("Ticket médio:   ", CURRENCY_FORMATTER.format(report.averageTicketAmount), columns),
          row("Perm. mediana:  ", formatDurationMinutes(report.medianStayMinutes), columns),
          row("Perm. média:    ", formatDurationMinutes(report.averageStayMinutes), columns),
        ]
      : []),

    ...(includeByVehicleType && report.byVehicleType.length > 0
      ? [
          divider(columns),
          centerLine("POR TIPO DE VEÍCULO", columns),
          ...report.byVehicleType.map((entry) =>
            row(`${vehicleTypeLabel(entry.vehicleType)} (${entry.count}): `, CURRENCY_FORMATTER.format(entry.revenue), columns)
          ),
        ]
      : []),

    ...(includeByPaymentMethod && report.byPaymentMethod.length > 0
      ? [
          divider(columns),
          centerLine("POR FORMA DE PAGAMENTO", columns),
          ...report.byPaymentMethod.map((entry) =>
            row(
              `${PAYMENT_METHOD_LABEL[entry.paymentMethod]} (${entry.count}): `,
              CURRENCY_FORMATTER.format(entry.revenue),
              columns
            )
          ),
        ]
      : []),

    ...(includeDailyRevenue && report.dailyRevenue.length > 0
      ? [
          divider(columns),
          centerLine("FATURAMENTO POR DIA", columns),
          ...report.dailyRevenue.map((day) => barLine(day.weekdayLabel, day.revenue, maxDailyRevenue, columns)),
        ]
      : []),

    ...(report.outlier
      ? [
          divider(columns),
          centerLine("! ATENÇÃO", columns),
          row("Placa:            ", formatPlate(report.outlier.plate), columns),
          row("Dias no pátio:    ", String(report.outlier.stayDays), columns),
          row("% do faturamento: ", `${Math.round(report.outlier.revenueShare * 100)}%`, columns),
        ]
      : []),

    ...(includeExitsDetail && report.exits.length > 0
      ? [
          divider(columns),
          centerLine("SAÍDAS DO PERÍODO", columns),
          ...report.exits.flatMap((exit) => [
            // Valor alinhado à direita: em 58mm a linha antiga cortava o preço.
            rowAligned(formatPlate(exit.plate), CURRENCY_FORMATTER.format(exit.amount), columns),
            rowAligned("  Entrada", shortDateTime(exit.entryTime), columns),
            rowAligned("  Saída", shortDateTime(exit.exitTime), columns),
            ...(exit.paymentMethod
              ? [rowAligned("  Pgto", paymentMethodDisplay(exit.paymentMethod, exit.chargedViaCieloTerminal), columns)]
              : []),
          ]),
        ]
      : []),

    divider(columns),
    centerLine(parking.footerMessage, columns),
  ];

  return lines.join("\n");
}

export function buildPeriodReportEscPos(
  data: PeriodReportReceiptData,
  width: PrinterPaperWidth = "58mm",
  options: PeriodReportPrintOptions = {}
): string {
  const body = buildPeriodReportText(data, width, options);

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, body, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
}

export class PrintService {
  constructor(private readonly adapter: IPrinterAdapter) {}

  async printEntryReceipt(data: EntryReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    return this.adapter.printReceipt(buildEntryReceiptText(data, width), width, RECEIPT_COLUMNS_BY_WIDTH[width]);
  }

  async printReservationReceipt(data: ReservationReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    return this.adapter.printReceipt(buildReservationReceiptText(data, width), width, RECEIPT_COLUMNS_BY_WIDTH[width]);
  }

  async printExitReceipt(data: ExitReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    return this.adapter.printReceipt(buildExitReceiptText(data, width), width, RECEIPT_COLUMNS_BY_WIDTH[width]);
  }

  async printPeriodReport(
    data: PeriodReportReceiptData,
    width: PrinterPaperWidth = "58mm",
    options?: PeriodReportPrintOptions
  ): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    return this.adapter.printReceipt(buildPeriodReportText(data, width, options), width, COLUMNS_BY_WIDTH[width]);
  }

  async exportPeriodReportPdf(
    data: PeriodReportReceiptData,
    width: PrinterPaperWidth = "58mm",
    options?: PeriodReportPrintOptions
  ): Promise<PrintResult> {
    const html = renderReceiptHtml(buildPeriodReportText(data, width, options), width, COLUMNS_BY_WIDTH[width]);
    return this.adapter.exportPdf(html);
  }
}
