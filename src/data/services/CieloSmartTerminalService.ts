import { Linking } from "react-native";
import CieloSmartPrinterNativeModule from "cielo-smart-printer";

/**
 * Deep-link contract for Cielo Smart terminals (L300, N950, DX8000, L400).
 * https://developercielo.github.io/manual/lio-local
 *
 * Payment (`lio://payment`) is not wired into the checkout flow yet —
 * building that request requires an `accessToken`/`clientID` from a Cielo
 * developer account, which the app doesn't have configured.
 *
 * Printing usava esse mesmo esquema (`lio://print`) até a Cielo reprovar a
 * certificação: o deep-link é "atira e reza" (Linking.openURL resolve antes
 * da maquininha sequer tentar imprimir) e o app nunca lia a resposta real
 * que a maquininha manda de volta. Foi substituído por
 * printCieloSmartReceiptNative, que usa o SDK oficial nativo
 * (com.cielo.lio:order-manager, ver modules/cielo-smart-printer) e só
 * resolve quando a maquininha confirma sucesso/erro/sem-papel de verdade.
 * As funções de deep-link de impressão abaixo (buildCieloSmartPrintUrl/
 * printCieloSmartReceipt/isCieloSmartTerminalAvailable) ficam só como
 * referência do formato antigo; nada mais as chama.
 */

export type CieloSmartPaymentCode =
  | "DEBITO_AVISTA"
  | "CREDITO_AVISTA"
  | "CREDITO_PARCELADO_LOJA"
  | "CREDITO_PARCELADO_ADM";

export interface CieloSmartPaymentRequest {
  accessToken: string;
  clientID: string;
  email: string;
  value: string;
  paymentCode: CieloSmartPaymentCode;
  installments?: number;
  reference?: string;
  merchantCode?: string;
}

export interface CieloSmartOrderResponse {
  statusCode: "1" | "2";
  authCode?: string;
  cieloCode?: string;
  amount?: string;
  brand?: string;
  id?: string;
  paidAmount?: string;
  pendingAmount?: string;
}

export interface CieloSmartErrorResponse {
  code: number;
  reason: string;
}

const RESPONSE_CALLBACK_URL = "order://response";

const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// RN/Hermes has no global Buffer/btoa/atob, so JSON<->base64 is done by hand.
function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let result = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const [b0, b1, b2] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    result += BASE64_CHARS[b0 >> 2];
    result += BASE64_CHARS[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)];
    result += b1 === undefined ? "=" : BASE64_CHARS[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)];
    result += b2 === undefined ? "=" : BASE64_CHARS[b2 & 0x3f];
  }
  return result;
}

function base64ToUtf8(base64: string): string {
  const clean = base64.replace(/=+$/, "");
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of clean) {
    buffer = (buffer << 6) | BASE64_CHARS.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

export function buildCieloSmartPaymentUrl(request: CieloSmartPaymentRequest): string {
  const payload = utf8ToBase64(JSON.stringify(request));
  return `lio://payment?request=${encodeURIComponent(payload)}&urlCallback=${encodeURIComponent(RESPONSE_CALLBACK_URL)}`;
}

export async function openCieloSmartPayment(request: CieloSmartPaymentRequest): Promise<void> {
  await Linking.openURL(buildCieloSmartPaymentUrl(request));
}

type CieloSmartPrintAlign = 0 | 1 | 2; // 0 direita, 1 esquerda, 2 centro

export interface CieloSmartPrintStyle {
  key_attributes_align?: CieloSmartPrintAlign;
  key_attributes_textsize?: number;
  key_attributes_typeface?: string;
}

export interface CieloSmartPrintRequest {
  operation: "PRINT_TEXT";
  styles: CieloSmartPrintStyle[];
  value: string[];
}

/**
 * O exemplo oficial do PRINT_TEXT na doc da Cielo termina o `value` com
 * "\n\n" — a guilhotina da maquininha corta logo depois do texto, sem
 * nenhuma margem própria. Sem essas linhas em branco no fim, o corte cai em
 * cima da última linha impressa (era o caso aqui: buildEntryReceiptText/
 * buildExitReceiptText/etc. terminam direto no rodapé, sem folga).
 */
const PRINT_FEED_LINES = "\n\n\n";

/**
 * A doc da Cielo declara os campos `key_attributes_textsize`/`typeface` mas
 * não documenta a escala numérica nem os nomes de fonte aceitos — o exemplo
 * oficial usa `styles: [{}]` (sem nenhum estilo), e é esse padrão da própria
 * maquininha que está saindo pequeno demais. "monospace" é família de fonte
 * padrão do Android (garante que os espaços usados para alinhar rótulo/valor
 * e as divisórias de "-" fiquem retos). 28 é um chute conservador pra maior
 * que o padrão sem estourar as 32 colunas da bobina de 58mm — ajustar aqui
 * depois de ver o comprovante real impresso.
 */
const RECEIPT_STYLE: CieloSmartPrintStyle = {
  key_attributes_align: 1,
  key_attributes_textsize: 28,
  key_attributes_typeface: "monospace",
};

export function buildCieloSmartPrintUrl(text: string): string {
  const request: CieloSmartPrintRequest = {
    operation: "PRINT_TEXT",
    styles: [RECEIPT_STYLE],
    value: [`${text}${PRINT_FEED_LINES}`],
  };
  const payload = utf8ToBase64(JSON.stringify(request));
  return `lio://print?request=${encodeURIComponent(payload)}&urlCallback=${encodeURIComponent(RESPONSE_CALLBACK_URL)}`;
}

/**
 * `Linking.canOpenURL` só enxerga o app da maquininha (pacote separado, fora
 * do nosso) se o scheme "lio" estiver declarado em `<queries>` no
 * AndroidManifest — ver plugins/withCieloSmart.js. Sem isso, a checagem
 * sempre volta `false` no Android 11+ mesmo com o LIO instalado.
 */
export async function isCieloSmartTerminalAvailable(): Promise<boolean> {
  try {
    return await Linking.canOpenURL("lio://print");
  } catch {
    return false;
  }
}

export async function printCieloSmartReceipt(text: string): Promise<void> {
  await Linking.openURL(buildCieloSmartPrintUrl(text));
}

/**
 * Parses the `order://response?response=<base64>&responsecode=0` deep link
 * the terminal opens the app with after a payment attempt.
 */
export function parseCieloSmartResponseUrl(
  url: string
): CieloSmartOrderResponse | CieloSmartErrorResponse | null {
  if (!url.startsWith(RESPONSE_CALLBACK_URL)) return null;

  const match = url.match(/[?&]response=([^&]+)/);
  const encoded = match?.[1];
  if (!encoded) return null;

  return JSON.parse(base64ToUtf8(decodeURIComponent(encoded)));
}

/**
 * O changelog do SDK só confirma compatibilidade testada com LIO ON/V3 e
 * DX8000 — L300/N950/L400 (citados na doc antiga do deep-link) podem não ter
 * o serviço OrderManager/PrinterManager da LIO pra vincular. Nesse caso o
 * `printText` nativo pode nunca chamar nenhum callback (nem sucesso, nem
 * erro) em vez de falhar rápido — sem esse limite a promise abaixo ficaria
 * pendurada pra sempre e o app pareceria travado no meio da impressão, que é
 * exatamente o sintoma que essa migração inteira existe pra eliminar.
 */
const NATIVE_PRINT_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

/**
 * Imprime via o SDK nativo oficial da Cielo (cielo.sdk.printer.PrinterManager,
 * ver modules/cielo-smart-printer) em vez do deep-link `lio://print`. Diferença
 * que importa: essa promise só resolve quando a maquininha confirma
 * sucesso/erro/sem-papel de verdade — não existe mais o "sucesso" otimista de
 * antes, que era reportado assim que `Linking.openURL` retornava.
 *
 * `CieloSmartPrinterNativeModule` é `null` em qualquer plataforma/dispositivo
 * sem esse serviço nativo (iOS, web, Android comum sem o app da LIO) — nesses
 * casos volta falha imediatamente pro CieloSmartPrintAdapter cair no fallback
 * (PrintService.ts), do mesmo jeito que o deep-link antigo fazia.
 */
export async function printCieloSmartReceiptNative(text: string): Promise<{ success: boolean; message: string }> {
  if (!CieloSmartPrinterNativeModule) {
    return { success: false, message: "Integração nativa da maquininha Cielo Smart não disponível." };
  }

  try {
    await withTimeout(
      CieloSmartPrinterNativeModule.printReceipt(text),
      NATIVE_PRINT_TIMEOUT_MS,
      "A maquininha não respondeu a tempo."
    );
    return { success: true, message: "Comprovante enviado para a impressora da maquininha." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível imprimir o comprovante na maquininha.";
    return { success: false, message };
  }
}
