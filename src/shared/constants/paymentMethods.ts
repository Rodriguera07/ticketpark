import { Ionicons } from "@expo/vector-icons";
import { PaymentMethod } from "@/domain/entities/Ticket";

export const PAYMENT_METHOD_ORDER: PaymentMethod[] = ["cash", "pix", "credit", "debit"];

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Dinheiro",
  pix: "Pix",
  credit: "Crédito",
  debit: "Débito",
};

export const PAYMENT_METHOD_ICON: Record<PaymentMethod, keyof typeof Ionicons.glyphMap> = {
  cash: "cash-outline",
  pix: "qr-code-outline",
  credit: "card-outline",
  debit: "card",
};
