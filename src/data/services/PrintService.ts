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
// impressora da maquininha Cielo quebra a linha com ~25 caracteres na fonte usada,
// então 24 garante que nada quebre (divisórias, CNPJ, datas) e o comprovante fique
// curto e centralizado. Os relatórios (tabelas) seguem com COLUMNS_BY_WIDTH.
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
  printRaw(payload: string): Promise<PrintResult>;
  /** Comprovante já renderizado como HTML estilizado (ticket com borda, negrito, centralizado). */
  printHtml(html: string): Promise<PrintResult>;
  /**
   * Texto puro do comprovante (mesmo body de buildEntryReceiptText/
   * buildExitReceiptText/etc.), antes de qualquer formatação — ponto de
   * entrada usado por PrintService.print*Receipt. Adaptadores que só sabem
   * imprimir HTML (Web/Native) o envolvem com renderReceiptHtml() aqui
   * dentro; adaptadores que falam a API nativa da maquininha (ex:
   * CieloSmartPrintAdapter) mandam o texto direto, sem HTML.
   */
  printReceipt(text: string): Promise<PrintResult>;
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

type ReceiptBlock =
  | { kind: "brand"; text: string }
  | { kind: "center"; text: string }
  | { kind: "title"; text: string }
  | { kind: "section"; text: string }
  | { kind: "rule"; heavy: boolean }
  | { kind: "row"; label: string; value: string; strong: boolean }
  | { kind: "bar"; label: string; value: string; ratio: number }
  | { kind: "plain"; text: string };

/**
 * Converte o texto de coluna fixa (buildEntryReceiptText & cia.) em blocos
 * semânticos. Os formatadores abaixo são a única fonte do texto, então as
 * convenções são estáveis: linha de "-"/"=" é divisória, linha com recuo é
 * centralizada, "rótulo␣␣valor" é uma linha de dados, "█" marca barra de
 * gráfico. Assim web, PDF e térmica compartilham o mesmo conteúdo, mas a tela
 * ganha um layout de verdade em vez de um bloco monoespaçado.
 */
function parseReceiptBlocks(bodyText: string): ReceiptBlock[] {
  const blocks: ReceiptBlock[] = [];
  let brandDone = false;
  for (const raw of bodyText.split("\n")) {
    if (!raw.trim()) continue;
    const trimmed = raw.trim();
    if (/^-{6,}$/.test(trimmed)) {
      blocks.push({ kind: "rule", heavy: false });
    } else if (/^={6,}$/.test(trimmed)) {
      blocks.push({ kind: "rule", heavy: true });
    } else if (raw.includes("█")) {
      const filled = (raw.match(/█/g) ?? []).length;
      const head = raw.replace(/█/g, "").trimEnd();
      const split = head.match(/^(\S+)\s+(.+)$/);
      blocks.push({ kind: "bar", label: split?.[1] ?? head, value: split?.[2] ?? "", ratio: Math.min(1, filled / 18) });
    } else if (/^\s+\S/.test(raw)) {
      if (!brandDone) {
        blocks.push({ kind: "brand", text: trimmed });
        brandDone = true;
      } else if (/^[A-ZÀ-Ú0-9 !]{4,}$/.test(trimmed)) {
        blocks.push({ kind: /^(COMPROVANTE|RELATORIO)/.test(trimmed) ? "title" : "section", text: trimmed });
      } else {
        blocks.push({ kind: "center", text: trimmed });
      }
    } else {
      const m = raw.match(/^(\S.*?)\s{2,}(\S.*)$/);
      if (m) {
        blocks.push({ kind: "row", label: m[1].replace(/:$/, ""), value: m[2].trim(), strong: /^(TOTAL PAGO|Faturado)/i.test(m[1]) });
      } else if (!brandDone) {
        blocks.push({ kind: "brand", text: trimmed });
        brandDone = true;
      } else {
        blocks.push({ kind: "plain", text: trimmed });
      }
    }
  }
  return blocks;
}

/** Código de barras decorativo e determinístico (mesmo comprovante → mesmo desenho). */
function barcodeSvg(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  let x = 0;
  let bars = "";
  for (let i = 0; i < 46; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const w = 1 + (h % 3);
    if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="34"/>`;
    x += w;
  }
  return `<svg viewBox="0 0 ${x} 34" preserveAspectRatio="none" class="barcode" aria-hidden="true">${bars}</svg>`;
}

const RECEIPT_CSS = `
@page { size: 58mm auto; margin: 2mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; color-scheme: light; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { background: #F4F1EA; display: flex; justify-content: center; padding: 22px 12px 34px;
  font-family: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif; color: #14161B; }
.ticket { width: 100%; max-width: 360px; background: #fff; position: relative;
  box-shadow: 0 18px 40px rgba(42,33,16,.16), 0 2px 6px rgba(42,33,16,.08);
  padding-bottom: 14px; }
.ticket::after { content: ""; position: absolute; left: 0; right: 0; bottom: -7px; height: 7px;
  background: radial-gradient(circle at 7px -1px, #F4F1EA 6px, #fff 6.5px) 0 0 / 14px 7px repeat-x; }
.head { background: linear-gradient(135deg, #14161B 0%, #232A38 60%, #4A3512 100%); color: #fff; padding: 22px 22px 22px; text-align: center; position: relative; }
.head::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 5px;
  background: repeating-linear-gradient(-45deg, #FFC933 0 10px, #14161B 10px 20px); }
.brand { font-size: 17px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; line-height: 1.25; }
.sub { font-size: 11px; color: #C9C4B4; margin-top: 4px; line-height: 1.4; }
.pill { display: inline-block; margin-top: 12px; padding: 5px 12px; border-radius: 99px; font-size: 10.5px; font-weight: 800; letter-spacing: .12em;
  color: #14161B; background: linear-gradient(135deg, #FFC933, #FF9A1F); }
.body { padding: 14px 22px 4px; }
.row { display: flex; align-items: baseline; gap: 8px; padding: 5px 0; font-size: 13px; }
.row .k { color: #6B675C; white-space: nowrap; }
.row .dots { flex: 1; border-bottom: 1.5px dotted #CFC9B8; transform: translateY(-3px); min-width: 12px; }
.row .v { font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
.rule { height: 0; border-top: 1.5px dashed #D9D3C2; margin: 10px 0; }
.rule.heavy { border-top: 3px solid #14161B; }
.section { font-size: 10.5px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #C2410C; margin: 4px 0 2px; }
.center { text-align: center; font-size: 12px; color: #5B5A55; line-height: 1.5; padding: 2px 0; }
.plain { font-size: 12px; color: #5B5A55; padding: 2px 0; }
.total { margin: 12px 0 6px; padding: 14px 16px; border-radius: 14px; color: #fff; display: flex; align-items: center; justify-content: space-between;
  background: linear-gradient(135deg, #14161B, #232A38); }
.total .k { font-size: 11px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: #C9C4B4; }
.total .v { font-size: 26px; font-weight: 800; color: #FFC933; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
.bar { display: grid; grid-template-columns: 36px 1fr auto; gap: 8px; align-items: center; padding: 3px 0; font-size: 12px; }
.bar .track { height: 8px; border-radius: 4px; background: #EEEAE0; overflow: hidden; }
.bar .fill { display: block; height: 100%; border-radius: 4px; background: linear-gradient(90deg, #FFC933, #F97316); }
.bar .v { font-weight: 700; font-variant-numeric: tabular-nums; }
.foot { padding: 6px 22px 6px; text-align: center; }
.foot .msg { font-size: 12px; color: #5B5A55; line-height: 1.5; }
.barcode { display: block; width: 78%; height: 34px; margin: 12px auto 4px; fill: #14161B; }
.legal { font-size: 9.5px; letter-spacing: .08em; text-transform: uppercase; color: #9A968B; }
/* Impressora térmica: preto e branco, compacto, ocupa a largura da bobina. */
@media print {
  * { color: #000 !important; font-weight: 800 !important; }
  body { background: #fff; padding: 0; display: block; }
  .ticket { max-width: none; width: 100%; box-shadow: none; padding-bottom: 0; }
  .ticket::after, .barcode, .head::after, .legal { display: none; }
  .head { background: #fff !important; color: #000; padding: 2px 0 6px; border-bottom: 2px solid #000; }
  .brand { font-size: 13px; letter-spacing: .02em; }
  .sub { color: #000; font-size: 10px; margin-top: 1px; }
  .pill { background: none; color: #000; border: 1.5px solid #000; margin-top: 4px; padding: 2px 8px; font-size: 10px; }
  .body { padding: 4px 0 0; }
  .row { font-size: 11px; padding: 1px 0; }
  .row .k { color: #000; }
  .row .dots { border-bottom-color: #000; }
  .rule { margin: 4px 0; border-top-color: #000; }
  .section { color: #000; font-size: 10px; }
  .center, .plain, .foot .msg { color: #000; font-size: 10px; }
  .total { background: #fff !important; color: #000; border: 2px solid #000; border-radius: 0; padding: 4px 6px; margin: 6px 0; }
  .total .k { color: #000; font-size: 10px; }
  .total .v { color: #000; font-size: 16px; }
  .bar .track { background: #fff; border: 1px solid #000; }
  .bar .fill { background: #000 !important; }
  .foot { padding: 4px 0 0; }
}
`;

function renderBlocks(blocks: ReceiptBlock[]): { head: string; body: string; foot: string } {
  const esc = escapeHtml;
  const headParts: string[] = [];
  const bodyParts: string[] = [];
  const footParts: string[] = [];
  let inHead = true;
  let lastRule = -1;
  blocks.forEach((b, i) => {
    if (b.kind === "rule") lastRule = i;
  });

  blocks.forEach((b, i) => {
    if (inHead) {
      if (b.kind === "brand") return void headParts.push(`<div class="brand">${esc(b.text)}</div>`);
      if (b.kind === "title") return void headParts.push(`<div class="pill">${esc(b.text)}</div>`);
      if (b.kind === "center") return void headParts.push(`<div class="sub">${esc(b.text)}</div>`);
      inHead = false;
      if (b.kind === "rule") return;
    }
    if (i > lastRule && (b.kind === "center" || b.kind === "plain")) {
      return void footParts.push(`<div class="msg">${esc(b.text)}</div>`);
    }
    switch (b.kind) {
      case "rule":
        bodyParts.push(`<div class="rule${b.heavy ? " heavy" : ""}"></div>`);
        break;
      case "row":
        bodyParts.push(
          b.strong
            ? `<div class="total"><span class="k">${esc(b.label)}</span><span class="v">${esc(b.value)}</span></div>`
            : `<div class="row"><span class="k">${esc(b.label)}</span><span class="dots"></span><span class="v">${esc(b.value)}</span></div>`
        );
        break;
      case "bar":
        bodyParts.push(
          `<div class="bar"><span>${esc(b.label)}</span><span class="track"><span class="fill" style="width:${Math.round(
            b.ratio * 100
          )}%"></span></span><span class="v">${esc(b.value)}</span></div>`
        );
        break;
      case "section":
      case "title":
        bodyParts.push(`<div class="section">${esc(b.text)}</div>`);
        break;
      case "brand":
      case "center":
        bodyParts.push(`<div class="center">${esc(b.text)}</div>`);
        break;
      case "plain":
        bodyParts.push(`<div class="plain">${esc(b.text)}</div>`);
        break;
    }
  });

  return { head: headParts.join(""), body: bodyParts.join(""), foot: footParts.join("") };
}

/**
 * Renderiza o comprovante como um ticket de verdade: cabeçalho em gradiente
 * "asfalto" com faixa de sinalização, linhas pontilhadas rótulo→valor, total
 * em destaque, borda inferior serrilhada e código de barras decorativo.
 * Compartilhado por WebPrintAdapter e NativePrintAdapter (impressão, PDF).
 */
function renderReceiptHtml(bodyText: string): string {
  const { head, body, foot } = renderBlocks(parseReceiptBlocks(bodyText));
  return (
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" /><title>Comprovante</title>` +
    `<style>${RECEIPT_CSS}</style></head><body><div class="ticket">` +
    `<div class="head">${head}</div><div class="body">${body}</div>` +
    `<div class="foot">${foot}${barcodeSvg(bodyText)}<div class="legal">Documento sem valor fiscal</div></div>` +
    `</div></body></html>`
  );
}

/**
 * Comprovante para bobina térmica: só texto monoespaçado, preto puro e em negrito, sem logotipo,
 * gradiente, código de barras nem cinza (térmica não imprime cor). 32 colunas cabem em ~54mm
 * com fonte de 10px.
 */
function renderThermalHtml(bodyText: string): string {
  return (
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" /><title>Comprovante</title>` +
    `<style>@page{size:58mm auto;margin:0}*{color:#000!important;background:#fff!important}` +
    `html,body{margin:0;padding:0}body{width:58mm;padding:1mm 0 4mm;text-align:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
    `pre{display:inline-block;text-align:left;margin:0 auto;font-family:"Courier New",Courier,monospace;font-size:10px;line-height:1.15;font-weight:900;` +
    `-webkit-text-stroke:.35px #000;white-space:pre;overflow:hidden}</style></head>` +
    `<body><pre>${escapeHtml(bodyText)}</pre></body></html>`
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
    return this.printReceipt(text);
  }

  async printReceipt(text: string): Promise<PrintResult> {
    return this.printHtml(renderThermalHtml(text));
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

  async printRaw(payload: string): Promise<PrintResult> {
    const text = payload.replace(ESC_POS_CONTROL_CODES, "").trim();
    return this.printReceipt(text);
  }

  async printReceipt(text: string): Promise<PrintResult> {
    return this.printHtml(renderThermalHtml(text));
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

  printRaw(payload: string): Promise<PrintResult> {
    return this.fallback.printRaw(payload);
  }

  printHtml(html: string): Promise<PrintResult> {
    return this.fallback.printHtml(html);
  }

  async printReceipt(text: string): Promise<PrintResult> {
    const result = await printCieloSmartReceiptNative(text);
    if (result.success) return result;

    const fallbackResult = await this.fallback.printReceipt(text);
    if (fallbackResult.success) return fallbackResult;
    // Os dois caminhos falharam: o erro da maquininha (sem papel, sem resposta...) é o que
    // o operador precisa ver, não o do diálogo de impressão do sistema.
    return { success: false, message: result.message };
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
  ticket: Pick<Ticket, "plate" | "vehicleModel" | "vehicleType" | "entryTime">;
}

function billingModeLabel(mode: BillingMode): string {
  return mode === "hourly" ? "Por Hora" : "Por Período";
}

function baseRateForVehicle(parking: Pick<ParkingConfig, "carRate" | "motorcycleRate">, vehicleType: VehicleType): number {
  return vehicleType === "car" ? parking.carRate : parking.motorcycleRate;
}

/**
 * Centraliza uma linha na largura da bobina. Texto mais longo que `columns`
 * (nome do estabelecimento, endereço, mensagem de rodapé — todos campos
 * livres configurados em Ajustes) quebra em várias linhas por palavra em vez
 * de ser cortado no meio: antes um rodapé longo saía truncado, faltando o
 * fim da frase.
 */
function centerLine(rawText: string | null | undefined, columns: number): string {
  const text = (rawText ?? "").trim();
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
  const left = label.trimEnd();
  const right = value.trim();
  const gap = columns - left.length - right.length;
  if (gap >= 2) return `${left}${" ".repeat(gap)}${right}`;
  // Não cabe numa linha só: o valor desce alinhado à direita em vez de ser cortado.
  const wrapped = right.length > columns ? right.slice(0, columns) : right;
  return `${left}\n${" ".repeat(Math.max(0, columns - wrapped.length))}${wrapped}`;
}

function divider(columns: number): string {
  return "-".repeat(columns);
}

/** dd/MM/aa HH:mm — mais curto que formatDateTime (cabe em 24 colunas ao lado do rótulo). */
function shortDateTime(iso: string): string {
  const date = new Date(iso);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yy} ${hh}:${mi}`;
}

/**
 * Cabeçalho padrão dos comprovantes — só ASCII em coluna fixa e sem linhas
 * pesadas, para ocupar pouco papel:
 *
 *   ESTACIONAMENTO EXEMPLO
 *   Av. Exemplo, 123 - Cidade
 *   CNPJ 00.000.000/0001-00
 *   ------------------------
 *   COMPROVANTE DE ENTRADA
 *   ------------------------
 */
function buildHeader(
  parking: { name?: string | null; cnpj?: string | null; address?: string | null; showAddressOnReceipt?: boolean; showCnpjOnReceipt?: boolean },
  title: string,
  columns: number
): string[] {
  return [
    centerLine((parking.name ?? "").toUpperCase(), columns),
    ...(parking.showAddressOnReceipt && parking.address ? [centerLine(parking.address, columns)] : []),
    ...(parking.showCnpjOnReceipt && parking.cnpj ? [centerLine(`CNPJ ${parking.cnpj}`, columns)] : []),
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
    ...buildHeader(parking, "COMPROVANTE DE ENTRADA", columns),
    row("Entrada", shortDateTime(ticket.entryTime), columns),
    row("Placa", formatPlate(ticket.plate), columns),
    ...(ticket.vehicleModel?.trim() ? [row("Modelo", ticket.vehicleModel.trim(), columns)] : []),
    row("Tipo", vehicleTypeLabel(ticket.vehicleType), columns),
    // O total só é conhecido na saída; na entrada mostramos a tarifa base contratada.
    row("Tarifa", CURRENCY_FORMATTER.format(baseRateForVehicle(parking, ticket.vehicleType)), columns),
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

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, ESC_POS.BOLD_ON, body, ESC_POS.BOLD_OFF, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
}

export interface ReservationReceiptData {
  parking: Pick<ParkingConfig, "name" | "cnpj" | "address" | "footerMessage" | "showCnpjOnReceipt" | "showAddressOnReceipt">;
  reservation: Pick<Reservation, "plate" | "vehicleModel" | "vehicleType" | "scheduledDate" | "createdAt" | "number">;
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
    ...buildHeader(parking, "COMPROVANTE DE RESERVA", columns),
    ...(reservation.number ? [row("Reserva", `n. ${reservation.number}`, columns)] : []),
    row("Para", dateOnlyToDate(reservation.scheduledDate).toLocaleDateString("pt-BR"), columns),
    row("Placa", formatPlate(reservation.plate), columns),
    ...(reservation.vehicleModel?.trim() ? [row("Modelo", reservation.vehicleModel.trim(), columns)] : []),
    row("Tipo", vehicleTypeLabel(reservation.vehicleType), columns),
    row("Feito em", shortDateTime(reservation.createdAt), columns),
    divider(columns),
    centerLine("Apresente na chegada.", columns),
    centerLine(parking.footerMessage, columns),
  ];

  return lines.join("\n");
}

export function buildReservationReceiptEscPos(data: ReservationReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const body = buildReservationReceiptText(data, width);

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, ESC_POS.BOLD_ON, body, ESC_POS.BOLD_OFF, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
}

export interface ExitReceiptData {
  parking: Pick<
    ParkingConfig,
    "name" | "cnpj" | "address" | "footerMessage" | "showCnpjOnReceipt" | "showAddressOnReceipt" | "showBreakdownOnReceipt"
  >;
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
  const columns = RECEIPT_COLUMNS_BY_WIDTH[width];
  const { parking, ticket } = data;

  const billedMinutes =
    ticket.exitTime != null
      ? Math.max(0, Math.ceil((new Date(ticket.exitTime).getTime() - new Date(ticket.entryTime).getTime()) / 60000))
      : 0;

  const lines = [
    ...buildHeader(parking, "COMPROVANTE DE SAÍDA", columns),
    row("Placa", formatPlate(ticket.plate), columns),
    ...(ticket.vehicleModel?.trim() ? [row("Modelo", ticket.vehicleModel.trim(), columns)] : []),
    row("Entrada", shortDateTime(ticket.entryTime), columns),
    row("Saída", ticket.exitTime ? shortDateTime(ticket.exitTime) : "-", columns),
    row("Permanência", formatDurationMinutes(billedMinutes), columns),
    ...(parking.showBreakdownOnReceipt
      ? [
          row("Valor base", CURRENCY_FORMATTER.format(ticket.baseAmount ?? 0), columns),
          ...(ticket.additionalAmount && ticket.additionalAmount > 0
            ? [row("Adicional", CURRENCY_FORMATTER.format(ticket.additionalAmount), columns)]
            : []),
        ]
      : []),
    divider(columns),
    row("TOTAL", CURRENCY_FORMATTER.format(ticket.amount ?? 0), columns),
    divider(columns),
    centerLine(parking.footerMessage, columns),
  ];

  return lines.join("\n");
}

export function buildExitReceiptEscPos(data: ExitReceiptData, width: PrinterPaperWidth = "58mm"): string {
  const body = buildExitReceiptText(data, width);

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, ESC_POS.BOLD_ON, body, ESC_POS.BOLD_OFF, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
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
    ...buildHeader({ name: parking.name, cnpj: parking.cnpj, showCnpjOnReceipt: true }, "RELATORIO CONSOLIDADO", columns),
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
            row("Placa: ", `${formatPlate(exit.plate)}  ${formatDateTime(exit.entryTime)}`, columns),
            row(
              "  → ",
              `${formatDateTime(exit.exitTime)}  ${CURRENCY_FORMATTER.format(exit.amount)}  ${
                exit.paymentMethod ? PAYMENT_METHOD_LABEL[exit.paymentMethod] : "-"
              }`,
              columns
            ),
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

  return [ESC_POS.INIT, ESC_POS.ALIGN_LEFT, ESC_POS.BOLD_ON, body, ESC_POS.BOLD_OFF, ESC_POS.FEED, ESC_POS.FEED, ESC_POS.CUT].join("");
}

export class PrintService {
  constructor(private readonly adapter: IPrinterAdapter) {}

  async printEntryReceipt(data: EntryReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    return this.adapter.printReceipt(buildEntryReceiptText(data, width));
  }

  async printReservationReceipt(data: ReservationReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    return this.adapter.printReceipt(buildReservationReceiptText(data, width));
  }

  async printExitReceipt(data: ExitReceiptData, width: PrinterPaperWidth = "58mm"): Promise<PrintResult> {
    const connected = await this.adapter.isConnected();
    if (!connected) {
      return { success: false, message: "Impressora não conectada." };
    }

    return this.adapter.printReceipt(buildExitReceiptText(data, width));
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

    return this.adapter.printReceipt(buildPeriodReportText(data, width, options));
  }

  async exportPeriodReportPdf(
    data: PeriodReportReceiptData,
    width: PrinterPaperWidth = "58mm",
    options?: PeriodReportPrintOptions
  ): Promise<PrintResult> {
    const html = renderReceiptHtml(buildPeriodReportText(data, width, options));
    return this.adapter.exportPdf(html);
  }
}
