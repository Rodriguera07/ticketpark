// Paleta "ticket de estacionamento" — visual intencionalmente distinto do
// tema escuro padrão do app (@/presentation/theme/colors). Usada nas telas
// que reforçam a metáfora de bilhete físico (login e painel do pátio).
export const ticketColors = {
  pageBackground: "#122029",
  card: "#F4EFE2",
  cardAlt: "#EDE6D4",
  notch: "#122029",
  accent: "#F2A925",
  accentText: "#241A05",
  textPrimary: "#211D14",
  textMuted: "#8C8570",
  textFaint: "#A3A08F",
  inputBackground: "#FFFFFF",
  inputBorder: "#E2DCC8",
  tabTrack: "#E8E1CD",
  link: "#3C6E91",
  danger: "#C6432E",
  footerText: "#5C6A72",
} as const;

// Largura confortável para telas de formulário (Entrada/Relatórios/Ajustes)
// na web — sem isso, botões e cards esticam para a largura toda do painel
// (que agora ocupa a tela inteira por causa da sidebar) e ficam desproporcionais.
export const FORM_MAX_WIDTH = 640;
