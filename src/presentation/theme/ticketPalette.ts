// Paleta "ParkFlow" — visual claro, azul/índigo como cor de marca, cartões
// brancos com sombra suave. Usada em todo o app (web largo com sidebar,
// mobile nativo e web estreito). As chaves são mantidas estáveis mesmo
// quando o significado visual muda, pra não obrigar reescrever todos os
// imports em cascata pelo app inteiro.
export const ticketColors = {
  pageBackground: "#3A3F4A",
  card: "#FFFFFF",
  cardAlt: "#F7F8FC",
  // Cor por trás do "recorte" de bilhete em cards decorativos — precisa
  // bater com o fundo da página pra o entalhe parecer transparente.
  notch: "#3A3F4A",

  // Texto que fica direto sobre o pageBackground (fora dos cards brancos),
  // como títulos de tela — precisa ser claro pra ler sobre o grafite.
  pageTitle: "#FFFFFF",
  pageTitleMuted: "#C7CBD6",

  accent: "#3B4FF5",
  accentAlt: "#6366F1",
  accentText: "#FFFFFF",
  accentMuted: "#EEF0FF",

  navy: "#141B34",
  navyText: "#FFFFFF",

  green: "#16A34A",
  greenBg: "#E7F6EE",
  amber: "#F59E0B",
  amberBg: "#FDF2DD",
  violet: "#7C3AED",
  violetBg: "#F1ECFE",

  grayBg: "#EEF0F6",
  line: "#ECEEF4",

  textPrimary: "#0F172A",
  textMuted: "#475569",
  textFaint: "#94A3B8",

  inputBackground: "#F4F5FA",
  inputBorder: "#E2E5F0",
  tabTrack: "#EEF0F6",
  link: "#3B4FF5",
  danger: "#DC2626",
  dangerBg: "#FDECEC",
  footerText: "#64748B",
} as const;

// Sombra suave padrão dos cartões do painel (mesma receita do mockup:
// blur alto, opacidade baixa). RN não aceita box-shadow com 2 camadas, então
// usamos só a mais perceptível; `elevation` cobre o Android.
export const cardShadow = {
  shadowColor: "#10182B",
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
