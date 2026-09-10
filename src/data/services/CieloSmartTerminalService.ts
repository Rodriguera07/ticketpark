import { Linking } from "react-native";

/**
 * Deep-link contract for Cielo Smart terminals (L300, N950, DX8000, L400).
 * https://developercielo.github.io/manual/lio-local
 *
 * Payment (`lio://payment`) is not wired into the checkout flow yet —
 * building that request requires an `accessToken`/`clientID` from a Cielo
 * developer account, which the app doesn't have configured. Printing
 * (`lio://print`), used by CieloSmartPrintAdapter in PrintService.ts, needs
 * no credentials and talks directly to the terminal's built-in thermal
 * printer.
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

export function buildCieloSmartPrintUrl(text: string): string {
  const request: CieloSmartPrintRequest = { operation: "PRINT_TEXT", styles: [{}], value: [text] };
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
