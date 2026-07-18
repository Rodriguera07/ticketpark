// Paleta da tela de Relatórios — visual "console de operação" (navy escuro +
// âmbar), deliberadamente distinta de @/presentation/theme/ticketPalette
// (cartão claro "ticket de papel"). O cupom em si dentro do preview usa
// branco/preto puro (igual ao HTML gerado por PrintService.renderReceiptHtml)
// em vez de tokens desta paleta, já que é uma superfície de "papel", não de
// interface — mantém as duas paletas escopadas por propósito, seguindo o
// mesmo padrão de ticketPalette.ts.
export const reportColors = {
  ink900: "#08131C",
  ink800: "#0C1B26",
  ink700: "#102433",
  ink600: "#16303F",
  line: "#1E3B4E",
  lineSoft: "#16303F",
  amber: "#FFC53D",
  amberSoft: "rgba(255,197,61,.12)",
  steel: "#2F5E79",
  text: "#E6F0F6",
  text2: "#93AFC0",
  text3: "#647F94",
} as const;
