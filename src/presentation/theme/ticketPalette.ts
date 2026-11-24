// Paleta "ParkFlow" — visual claro, azul/índigo como cor de marca, cartões
// brancos com sombra suave. Usada em todo o app (web largo com sidebar,
// mobile nativo e web estreito). As chaves são mantidas estáveis mesmo
// quando o significado visual muda, pra não obrigar reescrever todos os
// imports em cascata pelo app inteiro.
export const ticketColors = {
  pageBackground: "#F4F1EA",
  card: "#FFFFFF",
  cardAlt: "#FAF8F3",
  // Cor por trás do "recorte" de bilhete em cards decorativos — precisa
  // bater com o fundo da página pra o entalhe parecer transparente.
  notch: "#F4F1EA",

  // Texto que fica direto sobre o pageBackground (fora dos cards brancos),
  // como títulos de tela.
  pageTitle: "#14161B",
  pageTitleMuted: "#5B5A55",

  accent: "#C2410C",
  accentAlt: "#F59E0B",
  accentText: "#FFFFFF",
  accentMuted: "#FFF1DC",

  navy: "#14161B",
  navyText: "#FFFFFF",

  green: "#16A34A",
  greenBg: "#E7F6EE",
  amber: "#F59E0B",
  amberBg: "#FDF2DD",
  violet: "#0E7490",
  violetBg: "#DDF3F7",

  grayBg: "#EEEAE0",
  line: "#ECE7DA",

  textPrimary: "#14161B",
  textMuted: "#5B5A55",
  textFaint: "#9A968B",

  inputBackground: "#F7F4EC",
  inputBorder: "#E4DFD0",
  tabTrack: "#EEEAE0",
  link: "#C2410C",
  danger: "#DC2626",
  dangerBg: "#FDECEC",
  footerText: "#7A766B",
} as const;

// Sombra suave padrão dos cartões do painel (mesma receita do mockup:
// blur alto, opacidade baixa). RN não aceita box-shadow com 2 camadas, então
// usamos só a mais perceptível; `elevation` cobre o Android.
export const cardShadow = {
  shadowColor: "#2A2110",
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.06,
  shadowRadius: 20,
  elevation: 3,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 16,
  xl: 20,
  full: 999,
} as const;

// Largura confortável para telas de formulário (Entrada/Relatórios/Ajustes)
// na web — sem isso, botões e cards esticam para a largura toda do painel
// (que agora ocupa a tela inteira por causa da sidebar) e ficam desproporcionais.
export const FORM_MAX_WIDTH = 640;

// Gradientes da marca: "asfalto" (fundos escuros/hero) e "sinalização"
// (amarelo → laranja, ação principal). Texto sobre o sinalização é sempre
// tinta escura (ticketColors.ink) — contraste alto, igual placa de trânsito.
export const gradients = {
  asphalt: ["#14161B", "#232A38", "#3A2C12"],
  signal: ["#FFC933", "#FF9A1F", "#F97316"],
  signalSoft: ["#FFF3D6", "#FFE3B0"],
  teal: ["#0E7490", "#14B8A6"],
} as const;

export const ink = "#14161B";
