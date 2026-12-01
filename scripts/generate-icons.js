// Script utilitário (não faz parte do bundle do app) para gerar os assets de
// marca (icon/adaptive-icon/favicon/splash/brand-icon) a partir do ícone
// oficial fornecido pelo usuário (scripts/assets-src/icon-transparent.png —
// já recortado e com fundo transparente fora do "badge" arredondado) mais o
// wordmark "Go Ticket Park" desenhado como SVG (o logo horizontal fornecido
// é baixa resolução demais pra escalar bem, então o texto é recriado aqui).
const path = require("path");
const sharp = require("sharp");

const GOLD = "#F2A925"; // ticketColors.accent — mesma cor do fundo do badge
const CREAM = "#F5F5F0"; // texto em contraste sobre fundo escuro

const ASSETS_DIR = path.join(__dirname, "..", "assets");
const SRC_DIR = path.join(__dirname, "assets-src");
const BADGE_SRC = path.join(SRC_DIR, "icon-transparent.png");

function wordmarkSvg({ width, height }) {
  const fontSize = Math.round(height * 0.62);
  const y = Math.round(height / 2);
  return `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <text x="0" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" font-weight="800"
      dominant-baseline="central" dy="${Math.round(fontSize * 0.04)}">
      <tspan fill="${GOLD}">Go </tspan><tspan fill="${CREAM}">Ticket Park</tspan>
    </text>
  </svg>`;
}

async function run() {
  // App icon (iOS + base) — full bleed, opaque (iOS não aceita alpha).
  await sharp(BADGE_SRC)
    .resize(1024, 1024)
    .flatten({ background: GOLD })
    .png()
    .toFile(path.join(ASSETS_DIR, "icon.png"));

  // Android adaptive icon foreground — transparente, badge dentro da safe zone (~64%).
  const adaptiveBadge = await sharp(BADGE_SRC).resize(660, 660).toBuffer();
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: adaptiveBadge, gravity: "center" }])
    .png()
    .toFile(path.join(ASSETS_DIR, "adaptive-icon.png"));

  // Favicon — reaproveita a versão já opaca/nítida do ícone.
  await sharp(path.join(ASSETS_DIR, "icon.png")).resize(48, 48).png().toFile(path.join(ASSETS_DIR, "favicon.png"));

  // Splash — badge + wordmark "Go Ticket Park" lado a lado, canvas transparente
  // (revela o backgroundColor escuro do app.json por trás).
  const splashBadgeSize = 220;
  const splashBadge = await sharp(BADGE_SRC).resize(splashBadgeSize, splashBadgeSize).toBuffer();
  const wordmarkWidth = 560;
  const wordmarkHeight = 90;
  const wordmarkPng = await sharp(Buffer.from(wordmarkSvg({ width: wordmarkWidth, height: wordmarkHeight })))
    .png()
    .toBuffer();

  const gap = 24;
  const groupWidth = splashBadgeSize + gap + wordmarkWidth;
  const groupLeft = Math.round((1024 - groupWidth) / 2);
  const badgeTop = Math.round((1024 - splashBadgeSize) / 2);
  const wordmarkTop = Math.round((1024 - wordmarkHeight) / 2);

  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: splashBadge, left: groupLeft, top: badgeTop },
      { input: wordmarkPng, left: groupLeft + splashBadgeSize + gap, top: wordmarkTop },
    ])
    .png()
    .toFile(path.join(ASSETS_DIR, "splash.png"));

  // Ícone usado dentro do próprio app (BrandLogo) — maior uso real é 40px
  // (AppLoadingScreen); 160px dá margem de sobra até @4x sem carregar o PNG
  // de 512x512 inteiro (a Lighthouse flagrou isso como ~19KB desperdiçados
  // na tela de login, que usa o tamanho menor de 28px).
  await sharp(BADGE_SRC).resize(160, 160).png().toFile(path.join(ASSETS_DIR, "brand-icon.png"));

  console.log("Assets gerados em", ASSETS_DIR);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
