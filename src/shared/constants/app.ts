export const APP_NAME = "TicketPark";

// Número de WhatsApp do suporte, exibido nas telas de Ajustes e Política de
// Privacidade. Mantenha SUPPORT_WHATSAPP_NUMBER em formato E.164 (só dígitos,
// com DDI 55) — é o que a URL do wa.me espera.
export const SUPPORT_WHATSAPP_DISPLAY = "(13) 98828-6748";
export const SUPPORT_WHATSAPP_NUMBER = "5513988286748";

export const SUPPORT_EMAIL = "suporteticketpark@outlook.com";

export const CURRENCY_FORMATTER = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
