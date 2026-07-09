// Nomes já no formato que a API de pagamentos do Mercado Pago espera em
// payment_method_id — detecção por faixa de BIN (dígitos iniciais), sem
// precisar de uma chamada extra à API só para descobrir a bandeira.
export type CardBrand = "visa" | "master" | "amex" | "elo" | "hipercard" | "unknown";

const ELO_PREFIXES = ["4011", "4312", "4389", "4514", "4573", "6277", "6362", "6363", "650", "6516", "6550"];
const HIPERCARD_PREFIXES = ["606282", "3841"];

export function detectCardBrand(cardNumberDigits: string): CardBrand {
  if (ELO_PREFIXES.some((prefix) => cardNumberDigits.startsWith(prefix))) return "elo";
  if (HIPERCARD_PREFIXES.some((prefix) => cardNumberDigits.startsWith(prefix))) return "hipercard";
  if (/^4/.test(cardNumberDigits)) return "visa";
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(cardNumberDigits)) return "master";
  if (/^3[47]/.test(cardNumberDigits)) return "amex";
  return "unknown";
}

export function cardBrandLabel(brand: CardBrand): string {
  switch (brand) {
    case "visa":
      return "Visa";
    case "master":
      return "Mastercard";
    case "amex":
      return "American Express";
    case "elo":
      return "Elo";
    case "hipercard":
      return "Hipercard";
    default:
      return "";
  }
}
