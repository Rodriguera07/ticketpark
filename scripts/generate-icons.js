// Script utilitário (não faz parte do bundle do app) para gerar os assets de
// marca (icon/adaptive-icon/favicon/splash) a partir da logo oficial do app
// (badge dourado "P" + wordmark "TicketPark"), garantindo consistência
// visual entre o app e os ícones do sistema operacional.
const path = require("path");
const sharp = require("sharp");

const BG = "#122029"; // ticketColors.pageBackground
const CARD = "#F4EFE2"; // ticketColors.card — fundo do cartão da logo
const GOLD = "#F2A925"; // ticketColors.accent
const DARK = "#241A05"; // ticketColors.accentText
const WORDMARK_DARK = "#1F1B14"; // "Ticket" — quase preto, como na logo oficial

const ASSETS_DIR = path.join(__dirname, "..", "assets");

function badgeSvg({ size, badgeRatio, withBg, letterFill = DARK, badgeFill = GOLD }) {
  const badge = Math.round(size * badgeRatio);
  const x0 = Math.round((size - badge) / 2);
  const rx = Math.round(badge * 0.26);
  const cy = Math.round(size / 2);
  const fontSize = Math.round(badge * 0.56);

  const bg = withBg ? `<rect width="${size}" height="${size}" fill="${BG}"/>` : "";

  return `
  <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    ${bg}
    <rect x="${x0}" y="${x0}" width="${badge}" height="${badge}" rx="${rx}" fill="${badgeFill}"/>
    <text x="${size / 2}" y="${cy}" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}"
      font-weight="800" fill="${letterFill}" text-anchor="middle"
      dominant-baseline="central" dy="${Math.round(fontSize * 0.04)}">P</text>
  </svg>`;
}

/**
 * Lockup horizontal da logo oficial: cartão creme arredondado com o badge
 * dourado à esquerda e o wordmark "TicketPark" à direita — mesma composição
 * usada nos materiais de marca do app. Usado no splash (canvas maior ao
 * redor fica transparente, revelando o backgroundColor escuro do app.json).
 */
function logoCardSvg(canvasSize) {
  const cardWidth = Math.round(canvasSize * 0.78);
  const cardHeight = Math.round(cardWidth * 0.235);
  const cardX = Math.round((canvasSize - cardWidth) / 2);
  const cardY = Math.round((canvasSize - cardHeight) / 2);
  const cardRadius = Math.round(cardHeight * 0.26);

  const padding = Math.round(cardHeight * 0.18);
  const badge = cardHeight - padding * 2;
  const badgeX = cardX + padding;
  const badgeY = cardY + padding;
  const badgeRadius = Math.round(badge * 0.26);
  const badgeFontSize = Math.round(badge * 0.56);

  const textX = badgeX + badge + Math.round(badge * 0.28);
  const textY = cardY + cardHeight / 2;
  const wordFontSize = Math.round(cardHeight * 0.4);

  return `
  <svg width="${canvasSize}" height="${canvasSize}" viewBox="0 0 ${canvasSize} ${canvasSize}" xmlns="http://www.w3.org/2000/svg">
    <rect x="${cardX}" y="${cardY}" width="${cardWidth}" height="${cardHeight}" rx="${cardRadius}" fill="${CARD}"/>
    <rect x="${badgeX}" y="${badgeY}" width="${badge}" height="${badge}" rx="${badgeRadius}" fill="${GOLD}"/>
    <text x="${badgeX + badge / 2}" y="${cardY + cardHeight / 2}" font-family="Arial, Helvetica, sans-serif"
      font-size="${badgeFontSize}" font-weight="800" fill="${DARK}" text-anchor="middle"
      dominant-baseline="central" dy="${Math.round(badgeFontSize * 0.04)}">P</text>
    <text x="${textX}" y="${textY}" font-family="Arial, Helvetica, sans-serif" font-size="${wordFontSize}"
      font-weight="800" text-anchor="start" dominant-baseline="central" dy="${Math.round(wordFontSize * 0.04)}">
      <tspan fill="${WORDMARK_DARK}">Ticket</tspan><tspan fill="${GOLD}">Park</tspan>
    </text>
  </svg>`;
}

async function run() {
  // App icon (iOS + base) — full bleed, opaque background, só o badge (a
  // wordmark completa não cabe legível num ícone quadrado pequeno).
  await sharp(Buffer.from(badgeSvg({ size: 1024, badgeRatio: 0.58, withBg: true })))
    .png()
    .toFile(path.join(ASSETS_DIR, "icon.png"));

  // Android adaptive icon foreground — transparent bg, conteúdo dentro da safe zone (~66%).
  await sharp(Buffer.from(badgeSvg({ size: 1024, badgeRatio: 0.43, withBg: false })))
    .png()
    .toFile(path.join(ASSETS_DIR, "adaptive-icon.png"));

  // Favicon — renderizado maior e reduzido depois, pra ficar nítido.
  const faviconSvg = badgeSvg({ size: 512, badgeRatio: 0.86, withBg: true });
  await sharp(Buffer.from(faviconSvg)).resize(48, 48).png().toFile(path.join(ASSETS_DIR, "favicon.png"));

  // Splash — lockup completo da logo (badge + wordmark), igual ao material oficial da marca.
  await sharp(Buffer.from(logoCardSvg(1024))).png().toFile(path.join(ASSETS_DIR, "splash.png"));

  console.log("Assets gerados em", ASSETS_DIR);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
