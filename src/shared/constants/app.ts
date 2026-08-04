export const APP_NAME = "Go Ticket Park";

// Número de WhatsApp do suporte, exibido nas telas de Ajustes e Política de
// Privacidade. Mantenha SUPPORT_WHATSAPP_NUMBER em formato E.164 (só dígitos,
// com DDI 55) — é o que a URL do wa.me espera.
export const SUPPORT_WHATSAPP_DISPLAY = "(13) 98828-6748";
export const SUPPORT_WHATSAPP_NUMBER = "5513988286748";

export const SUPPORT_EMAIL = "suporteticketpark@outlook.com";

// Abaixo disso, a área (tabs) na web troca a sidebar fixa por um menu
// hamburguer (é a largura de um navegador de celular ou janela estreita).
export const WEB_NARROW_BREAKPOINT = 860;

export const CURRENCY_FORMATTER = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

// Precisa bater exatamente com PRIVACY_POLICY_VERSION em
// server/lib/consentStore.ts — bump os dois juntos sempre que o texto da
// política mudar de forma relevante (isso reabre o gate de aceite pra quem
// já aceitou uma versão anterior).
export const PRIVACY_POLICY_VERSION = "2026-08-04";
