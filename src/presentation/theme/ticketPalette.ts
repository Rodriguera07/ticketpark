// Paleta "Painel Noturno 3D" — redesign 2026-12: fundo escuro com glows
// âmbar/ciano, cartões em gradiente navy, acentos em gradiente dourado→laranja,
// elementos skeuomórficos. Substitui a paleta anterior ("Ouro Noturno": creme/
// preto/dourado). As chaves são mantidas estáveis mesmo quando o significado
// visual muda, pra não obrigar reescrever todos os imports em cascata pelo
// app inteiro — só os VALORES trocaram aqui; quem consome `ticketColors.*`
// sem mudança nenhuma já herda o tema novo.
//
// Cores de 8 dígitos (#RRGGBBAA) são usadas de propósito pra valores que na
// referência original eram `rgba(...)` — React Native aceita esse formato
// nativamente, sem precisar de biblioteca extra.
export const ticketColors = {
  pageBackground: "#080B12",
  card: "#141B2A",
  // Fim do gradiente vertical do card (linear-gradient(180deg, card, cardGradientEnd))
  // — usar junto de `card` em componentes que aplicam LinearGradient; quem só
  // usa `card` como cor sólida continua funcionando (fica no tom mais claro).
  cardGradientEnd: "#0E1420",
  cardAlt: "#1A2232",
  // Cor por trás do "recorte" de bilhete em cards decorativos — precisa
  // bater com o fundo da página pra o entalhe parecer transparente.
  notch: "#080B12",

  // Texto que fica direto sobre o pageBackground (fora dos cards), como
  // títulos de tela.
  pageTitle: "#EEF1F7",
  pageTitleMuted: "#A3ADC2",

  // Acento principal: botões primários usam um gradiente de 3 pontas
  // (accentGradientStart→Mid→End) via expo-linear-gradient; `accent` sozinho
  // é o tom médio, usado onde só uma cor sólida é possível (ex: ícones,
  // bordas, texto de destaque). Saturação subida em 2026-12 (o primeiro tom
  // ficava claro/pastel demais no botão "Entrar no painel" — pediu mais
  // peso visual).
  accent: "#FF9100",
  accentGradientStart: "#FFC247",
  accentGradientMid: "#FF9100",
  accentGradientEnd: "#FF5A1A",
  // Dourado claro — chips/destaques secundários e hover de borda de card.
  accentAlt: "#FFD27A",
  // Texto sobre o gradiente primário (fundo claro/dourado) precisa de texto
  // escuro, não branco.
  accentText: "#1B1206",
  // Fundo translúcido dourado — usado em chips/realces sutis (ex: vaga
  // selecionada, caixa de "vaga sugerida").
  accentMuted: "#FFD27A24",

  // Card escuro de contraste (ex: TodaySummaryCard) — mais escuro que `card`,
  // pensado pra ficar por cima do fundo já escuro sem se confundir com ele.
  navy: "#111827",
  navyText: "#EEF1F7",

  // Acento "moto" (ciano) — usado em blocos/legendas que distinguem moto de
  // carro (LotMap3D, legendas de mapa do pátio).
  motoAccentStart: "#A5EEFF",
  motoAccentEnd: "#2BB8E0",
  // Fundo translúcido ciano — equivalente a `accentMuted`, pro selo/stub de
  // moto nos cards de veículo (ticket do pátio).
  motoMuted: "#2BB8E024",

  // Sucesso/perigo nos tons já pensados pra contraste AA sobre fundo escuro
  // (textos/ícones com significado) — ver auditoria Lighthouse de 2026-12
  // para o motivo de existirem tons "Strong" separados dos tons "vivos" de
  // uso só gráfico (pontinho de status, ícone sem texto).
  green: "#34D399",
  greenStrong: "#6EE7B7",
  greenBg: "#123A2C",
  amber: "#FFB547",
  amberStrong: "#FFD27A",
  amberBg: "#2A1F10",
  violet: "#A78BFA",
  violetBg: "#170C3D",

  grayBg: "#0E1420",
  line: "#FFFFFF12",

  textPrimary: "#EEF1F7",
  textMuted: "#A3ADC2",
  textFaint: "#8792A8",
  // Rótulo mono em caixa alta (ex: "AO VIVO", "AGORA") — tom mais apagado
  // que textFaint, só pra esses rótulos decorativos.
  textLabel: "#7F8AA0",

  inputBackground: "#0A0F18",
  inputBorder: "#FFFFFF17",
  tabTrack: "#0A0F18",
  link: "#FFC864",
  // Radix red11 trocado pelo tom de perigo do redesign — mesma função
  // (texto/ícone de erro com significado sobre fundo escuro). Deliberadamente
  // suave (não serve pra preencher botão sólido — fica desbotado; ver
  // dangerSolid pra isso).
  danger: "#FCA5A5",
  dangerBg: "#F8717114",
  // Vermelho vivo pra BOTÕES sólidos de ação destrutiva (Sair da conta,
  // Excluir conta, Cancelar check-in/reserva) — `danger` acima é pálido de
  // propósito (pensado pra texto/ícone sobre fundo escuro) e ficava
  // "desbotado" demais quando usado como preenchimento de botão inteiro.
  dangerSolid: "#EF4444",
  dangerSolidText: "#FFFFFF",
  footerText: "#8792A8",

  // Bordas/sombras reaproveitadas em vários cards — nomeadas pra não
  // repetir o mesmo literal rgba em cada componente novo.
  cardBorder: "#FFFFFF12",
  cardBorderHover: "#FFB5474D",
  focusRing: "#FFB54726",

  // Gradiente da sidebar (linear-gradient(180deg, sidebarGradientStart, sidebarGradientEnd)).
  sidebarGradientStart: "#0E131F",
  sidebarGradientEnd: "#0A0E17",

  // Glows decorativos do fundo da página (radial-gradients na referência) —
  // usados como stops de LinearGradient em overlays decorativos pontuais,
  // não como cor de fundo sólida.
  glowOrange: "#FF963C1A",
  glowCyan: "#2BB8E00F",
} as const;

// Sombra padrão dos cartões do painel — RN só aceita uma camada de sombra
// (iOS shadowOffset/Opacity/Radius; `elevation` cobre o Android), por isso
// a sombra de destaque interno (inset) da referência não é replicada aqui,
// só a sombra externa grande e suave.
export const cardShadow = {
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 16 },
  shadowOpacity: 0.55,
  shadowRadius: 32,
  elevation: 8,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 12,
  xl: 22,
  full: 999,
} as const;

// Gradiente de fundo da página — aproximação em gradiente linear dos dois
// radial-gradients (glow âmbar/ciano) + base #080B12 da referência; RN não
// tem radial-gradient nativo multi-stop barato o bastante pra repetir em
// toda tela, então o "esquentar" de canto que a referência faz com radial
// fica, aqui, num gradiente diagonal sutil na mesma direção.
export const PAGE_GRADIENT_COLORS = ["#0B0E16", "#080B12", "#140E08"] as const;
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
