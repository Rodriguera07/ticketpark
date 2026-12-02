import { ScrollViewStyleReset } from "expo-router/html";
import { APP_NAME } from "@/shared/constants/app";

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#080B12" />
        <meta
          name="description"
          content="Gestão de estacionamento: controle de entrada e saída de veículos, tarifas por hora ou período, comprovantes, relatórios e pagamento na maquininha."
        />
        <title>{APP_NAME}</title>

        {/* Sem isso o navegador não tinha nenhum manifest pra avaliar os
            critérios de instalação (ícones, display:standalone, start_url) —
            o botão "Instalar app" simplesmente não aparecia, com ou sem
            qualquer UI própria pedindo pra instalar. */}
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/icons/icon-512.png" sizes="512x512" type="image/png" />
        {/* iOS Safari ignora o manifest pra ícone/modo "standalone" — precisa
            desses meta/link específicos da Apple pra "Adicionar à Tela de
            Início" abrir sem a barra do navegador e com o ícone certo. */}
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content={APP_NAME} />

        <ScrollViewStyleReset />

        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
        {/* Remove o anel de foco azul/branco nativo do navegador nos campos
            de texto (RN Web renderiza <input> de verdade por baixo) — o app
            já desenha o próprio destaque de foco (borda/glow âmbar) em cima
            do wrapper; sem isso, o anel nativo ficava visível por cima do
            fundo escuro, parecendo um "sombreado branco" feio no campo. */}
        <style dangerouslySetInnerHTML={{ __html: inputOutlineReset }} />
        {/* Chrome historicamente só oferece "Instalar app" com um service
            worker registrado (com handler de fetch) além do manifest — sem
            cache nenhum de propósito (ver public/sw.js), só pra cumprir esse
            critério sem arriscar servir um bundle velho depois de um deploy. */}
        <script dangerouslySetInnerHTML={{ __html: registerServiceWorker }} />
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
    background-color: #080B12;
  }
`;

const inputOutlineReset = `
  input, textarea {
    outline: none;
  }
`;

const registerServiceWorker = `
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  }
`;
