export const APP_NAME = "TicketPark";

// Abaixo disso, a área (tabs) na web troca a sidebar fixa por um menu
// hamburguer (é a largura de um navegador de celular ou janela estreita).
export const WEB_NARROW_BREAKPOINT = 860;

export const CURRENCY_FORMATTER = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
