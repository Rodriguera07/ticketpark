// Paleta "Oceânico/Esmeralda/Ardósia" — redesign 2026-12: fundo claro
// (ardósia `#F1F5F9`), superfícies brancas, acento primário teal `#0B4F6C`
// (gradiente de marca `#007791→#0B4F6C→#0F172A` só em destaques selecionados
// e no hero do Login), acento positivo esmeralda `#10B981`. Substitui a
// paleta anterior ("Painel Noturno 3D": fundo escuro, glows âmbar/ciano,
// gradiente dourado→laranja). As chaves são mantidas estáveis mesmo quando o
// significado visual muda, pra não obrigar reescrever todos os imports em
// cascata pelo app inteiro — só os VALORES trocaram aqui; quem consome
// `ticketColors.*` sem mudança nenhuma já herda o tema novo.
//
// Âmbar/violeta (amber*/violet*) são mantidos de propósito como cores
// SEMÂNTICAS (aviso/categoria — LED do impressor, badge "vence em breve",
// ícone de moto vs carro), não como parte da identidade visual decorativa —
// "sem cores quentes" no brief se refere à marca/gráficos, não a esses
// estados funcionais.
//
// Cores de 8 dígitos (#RRGGBBAA) são usadas de propósito pra valores que na
// referência original eram `rgba(...)` — React Native aceita esse formato
// nativamente, sem precisar de biblioteca extra.
export const ticketColors = {
  pageBackground: "#F1F5F9",
  card: "#FFFFFF",
  // Fim do gradiente vertical do card (linear-gradient(180deg, card, cardGradientEnd))
  // — usar junto de `card` em componentes que aplicam LinearGradient; quem só
  // usa `card` como cor sólida continua funcionando (fica no tom mais claro).
  cardGradientEnd: "#F8FAFC",
  cardAlt: "#F8FAFC",
  // Cor por trás do "recorte" de bilhete em cards decorativos — precisa
  // bater com o fundo da página pra o entalhe parecer transparente.
  notch: "#F1F5F9",

  // Texto que fica direto sobre o pageBackground (fora dos cards), como
  // títulos de tela.
  pageTitle: "#0F172A",
  pageTitleMuted: "#64748B",

  // Acento principal: botões primários usam um gradiente de 3 pontas
  // (accentGradientStart→Mid→End, trio de marca) via expo-linear-gradient;
  // `accent` sozinho é o tom médio, usado onde só uma cor sólida é possível
  // (ex: ícones, bordas, texto de destaque).
  accent: "#0B4F6C",
  accentGradientStart: "#007791",
  accentGradientMid: "#0B4F6C",
  accentGradientEnd: "#0F172A",
  // Teal claro — chips/destaques secundários e hover de borda de card.
  accentAlt: "#5EEAD4",
  // Texto sobre o gradiente primário (fundo teal/navy escuro) precisa de
  // texto claro, não escuro.
  accentText: "#FFFFFF",
  // Fundo translúcido teal — usado em chips/realces sutis (ex: vaga
  // selecionada, caixa de "vaga sugerida").
  accentMuted: "#0B4F6C1F",

  // Card escuro de contraste (ex: TodaySummaryCard, Toast) — deliberadamente
  // mais escuro que `card`, pensado pra se destacar sobre o fundo claro sem
  // se confundir com os cards brancos comuns.
  navy: "#0F172A",
  navyText: "#F8FAFC",

  // Acento "moto" (ciano) — usado em blocos/legendas que distinguem moto de
  // carro (LotMap3D, legendas de mapa do pátio). Já era um tom frio/oceânico;
  // mantido como está.
  motoAccentStart: "#A5EEFF",
  motoAccentEnd: "#2BB8E0",
  // Fundo translúcido ciano — equivalente a `accentMuted`, pro selo/stub de
  // moto nos cards de veículo (ticket do pátio).
  motoMuted: "#2BB8E024",

  // Sucesso/aviso/perigo com contraste AA sobre fundo claro. `green` é o tom
  // vivo (pontinho de status, ícone sem texto), `greenStrong` é o tom com
  // contraste real pra texto/ícone com significado, `greenBg` é o fundo do
  // badge — mapeados 1:1 pro badge "vaga livre"/"pago" pedido no brief.
  green: "#10B981",
  greenStrong: "#065F46",
  greenBg: "#ECFDF5",
  // Âmbar semântico (aviso/pendente — LED do impressor, "vence em breve"),
  // não decorativo.
  amber: "#F59E0B",
  amberStrong: "#92400E",
  amberBg: "#FFFBEB",
  // Violeta semântico (categoria "moto" em paineis de reserva), não decorativo.
  violet: "#7C3AED",
  violetBg: "#EDE9FE",

  grayBg: "#F1F5F9",
  line: "#E2E8F0",

  textPrimary: "#0F172A",
  textMuted: "#64748B",
  textFaint: "#94A3B8",
  // Rótulo mono em caixa alta (ex: "AO VIVO", "AGORA") — tom mais apagado
  // que textFaint, só pra esses rótulos decorativos.
  textLabel: "#64748B",

  inputBackground: "#F8FAFC",
  inputBorder: "#E2E8F0",
  tabTrack: "#E2E8F0",
  link: "#0B4F6C",
  // Tom de perigo pensado pra contraste sobre fundo claro (texto/ícone com
  // significado). Deliberadamente não tão escuro quanto dangerSolid — ver
  // dangerSolid pra botões sólidos de ação destrutiva.
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  // Vermelho vivo pra BOTÕES sólidos de ação destrutiva (Sair da conta,
  // Excluir conta, Cancelar check-in/reserva).
  dangerSolid: "#EF4444",
  dangerSolidText: "#FFFFFF",
  footerText: "#94A3B8",

  // Bordas/sombras reaproveitadas em vários cards — nomeadas pra não
  // repetir o mesmo literal em cada componente novo.
  cardBorder: "#E2E8F0",
  cardBorderHover: "#0B4F6C4D",
  focusRing: "#0B4F6C26",

  // Fundo da sidebar (linear-gradient(180deg, sidebarGradientStart, sidebarGradientEnd))
  // — mesmo valor nos dois stops de propósito: o brief pede fundo branco
  // chapado, não gradiente; manter os dois stops iguais faz o componente
  // `LinearGradient` existente renderizar como branco sólido sem precisar
  // trocar pra um `View` comum.
  sidebarGradientStart: "#FFFFFF",
  sidebarGradientEnd: "#FFFFFF",
} as const;

// Sombra padrão dos cartões do painel — RN só aceita uma camada de sombra
// (iOS shadowOffset/Opacity/Radius; `elevation` cobre o Android). Opacidade
// bem mais baixa que no tema escuro (0.55 lá) porque aqui a sombra cai sobre
// cards brancos num fundo claro — a mesma opacidade pesada viraria um halo
// preto visível em vez de elevação sutil.
export const cardShadow = {
  shadowColor: "#0F172A",
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.08,
  shadowRadius: 24,
  elevation: 3,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 12,
  xl: 22,
  full: 999,
} as const;

// Gradiente de fundo da página — chapado (3 stops iguais) no novo tema: o
// brief pede fundo liso `#F1F5F9`, sem glow âmbar/ciano. Mantido como
// gradiente (em vez de cor sólida) só pra não precisar mudar a assinatura de
// `PageBackground.tsx`, que já espera um array de cores/locations.
export const PAGE_GRADIENT_COLORS = ["#F1F5F9", "#F1F5F9", "#F1F5F9"] as const;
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
