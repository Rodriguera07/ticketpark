// Paleta "Ouro Noturno" — marca em preto/dourado sobre fundo creme, cartões
// brancos com sombra suave. Usada em todo o app (web largo com sidebar,
// mobile nativo e web estreito). As chaves são mantidas estáveis mesmo
// quando o significado visual muda, pra não obrigar reescrever todos os
// imports em cascata pelo app inteiro.
//
// As 5 cores de marca são F6F6F4 (creme), 000000 (preto), 303030 (chumbo),
// FFD85E (dourado) e FBEDB9 (dourado claro). As demais chaves abaixo são
// tons neutros *derivados* dessas 5 (cinzas levemente quentes, dourado
// escurecido pra texto de link) — necessários pra dar hierarquia de texto/
// superfície que 5 cores sozinhas não cobrem, mas desenhados pra ficarem
// discretos e não competir com as cores de marca.
export const ticketColors = {
  pageBackground: "#F6F6F4",
  card: "#FFFFFF",
  cardAlt: "#FBEDB9",
  // Cor por trás do "recorte" de bilhete em cards decorativos — precisa
  // bater com o fundo da página pra o entalhe parecer transparente.
  notch: "#F6F6F4",

  // Texto que fica direto sobre o pageBackground (fora dos cards brancos),
  // como títulos de tela.
  pageTitle: "#000000",
  pageTitleMuted: "#303030",

  accent: "#000000",
  accentAlt: "#FFD85E",
  accentText: "#FFFFFF",
  accentMuted: "#FBEDB9",

  navy: "#000000",
  navyText: "#FFFFFF",

  green: "#16A34A",
  greenBg: "#E7F6EE",
  amber: "#F59E0B",
  amberBg: "#FDF2DD",
  violet: "#7C3AED",
  violetBg: "#F1ECFE",

  grayBg: "#EFEFEA",
  line: "#E7E7E1",

  textPrimary: "#000000",
  textMuted: "#4A4A47",
  textFaint: "#8C8C86",

  inputBackground: "#F1F1EB",
  inputBorder: "#E3E3DB",
  tabTrack: "#EFEFE8",
  link: "#8A6A12",
  danger: "#DC2626",
  dangerBg: "#FDECEC",
  footerText: "#5C5C58",
} as const;

// Sombra suave padrão dos cartões do painel (mesma receita do mockup:
// blur alto, opacidade baixa). RN não aceita box-shadow com 2 camadas, então
// usamos só a mais perceptível; `elevation` cobre o Android.
export const cardShadow = {
  shadowColor: "#1A1A16",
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

// Gradiente de fundo usado no "canvas" por trás dos cards em toda tela do
// app (login, painel, ajustes, etc.) — creme/branco esquentando pra um
// dourado bem suave no canto, igual ao mockup de referência (fundo quase
// branco no topo, aquecendo pra #FBEDB9 na direção oposta). Os cards continuam
// brancos sólidos por cima (ticketColors.card) — só o fundo da página virou
// gradiente.
export const PAGE_GRADIENT_COLORS = ["#FFFFFF", "#F6F6F4", "#FBEDB9"] as const;
export const PAGE_GRADIENT_LOCATIONS = [0, 0.55, 1] as const;
export const PAGE_GRADIENT_START = { x: 0.1, y: 0 };
export const PAGE_GRADIENT_END = { x: 0.9, y: 1 };

// Largura confortável para telas de formulário (Entrada/Relatórios/Ajustes)
// na web — sem isso, botões e cards esticam para a largura toda do painel
// (que agora ocupa a tela inteira por causa da sidebar) e ficam desproporcionais.
export const FORM_MAX_WIDTH = 640;

// Limites de largura pro conteúdo das telas largas (sidebar) em monitores
// ultrawide — sem isso, o conteúdo esticaria até a borda da tela num monitor
// de 2560px+, deixando colunas/cards com espaçamento desproporcional.
// DASHBOARD_MAX_WIDTH: telas densas em grid (Painel). WIDE_CONTENT_MAX_WIDTH:
// telas de formulário/lista mais estreitas (Ajustes, Histórico, Relatórios).
export const DASHBOARD_MAX_WIDTH = 1600;
export const WIDE_CONTENT_MAX_WIDTH = 1100;
