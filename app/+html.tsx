import { ScrollViewStyleReset } from "expo-router/html";
import { APP_NAME } from "@/shared/constants/app";

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#F6F6F4" />
        <title>{APP_NAME}</title>

        <ScrollViewStyleReset />

        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

// Fundo estático (antes do React montar) — tem que bater com o creme
// (ticketColors.pageBackground / início do gradiente de PageBackground) que
// a 1ª tela real (AppLoadingScreen) usa. Antes era #0A0A0A (quase preto): num
// F5 de verdade (recarrega o HTML do zero, ao contrário de uma navegação
// dentro do app), esse preto aparecia por um instante antes do JS montar e
// pintar o fundo creme de verdade — um "flash" escuro bem visível e
// desconexo da paleta clara do app.
const responsiveBackground = `
  html, body, #root {
    height: 100%;
    background-color: #F6F6F4;
  }
`;
