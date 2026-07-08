// Script utilitário (não faz parte do bundle do app) para gerar os assets de
// marca (icon/adaptive-icon/favicon/splash) a partir da mesma paleta usada no
// badge de login (AuthScreen), garantindo consistência visual entre o app e
// os ícones do sistema operacional.
const path = require("path");
const sharp = require("sharp");

const BG = "#122029"; // ticketColors.pageBackground
const GOLD = "#F2A925"; // ticketColors.accent
const DARK = "#241A05"; // ticketColors.accentText
const OFFWHITE = "#F5F5F0";

const ASSETS_DIR = path.join(__dirname, "..", "assets");

function badgeSvg({ size, badgeRatio, withNotches, withBg, letterFill = DARK, badgeFill = GOLD }) {
  const badge = Math.round(size * badgeRatio);
  const x0 = Math.round((size - badge) / 2);
  const rx = Math.round(badge * 0.22);
  const cy = Math.round(size / 2);
  const fontSize = Math.round(badge * 0.56);
  const notchR = Math.round(badge * 0.07);

  const bg = withBg ? `<rect width="${size}" height="${size}" fill="${BG}"/>` : "";
  const notches = withNotches
    ? `<circle cx="${x0}" cy="${cy}" r="${notchR}" fill="${BG}"/>
       <circle cx="${x0 + badge}" cy="${cy}" r="${notchR}" fill="${BG}"/>`
    : "";

  return `
  <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    ${bg}
    <rect x="${x0}" y="${x0}" width="${badge}" height="${badge}" rx="${rx}" fill="${badgeFill}"/>
    ${notches}
    <text x="${size / 2}" y="${cy}" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}"
      font-weight="800" fill="${letterFill}" text-anchor="middle"
      dominant-baseline="central" dy="${Math.round(fontSize * 0.04)}">P</text>
  </svg>`;
}

function splashSvg(size) {
  const badge = Math.round(size * 0.34);
  const x0 = Math.round((size - badge) / 2);
  const rx = Math.round(badge * 0.22);
  const badgeCenterY = Math.round(size * 0.44);
  const fontSize = Math.round(badge * 0.56);
  const wordmarkY = Math.round(badgeCenterY + badge / 2 + size * 0.09);
  const wordSize = Math.round(size * 0.062);

  return `
  <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect x="${x0}" y="${badgeCenterY - badge / 2}" width="${badge}" height="${badge}" rx="${rx}" fill="${GOLD}"/>
    <text x="${size / 2}" y="${badgeCenterY}" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}"
      font-weight="800" fill="${DARK}" text-anchor="middle" dominant-baseline="central"
      dy="${Math.round(fontSize * 0.04)}">P</text>
    <text x="${size / 2}" y="${wordmarkY}" font-family="Arial, Helvetica, sans-serif" font-size="${wordSize}"
      font-weight="700" text-anchor="middle" dominant-baseline="central">
      <tspan fill="${OFFWHITE}">Ticket</tspan><tspan fill="${GOLD}">Park</tspan>
    </text>
  </svg>`;
}

async function run() {
  // App icon (iOS + base) — full bleed, opaque background.
  await sharp(Buffer.from(badgeSvg({ size: 1024, badgeRatio: 0.58, withNotches: true, withBg: true })))
    .png()
    .toFile(path.join(ASSETS_DIR, "icon.png"));

  // Android adaptive icon foreground — transparent bg, content inside safe zone (~66%).
  await sharp(Buffer.from(badgeSvg({ size: 1024, badgeRatio: 0.43, withNotches: true, withBg: false })))
    .png()
    .toFile(path.join(ASSETS_DIR, "adaptive-icon.png"));

  // Favicon — rendered larger then downsized for crisper edges, no notches (too small to read).
  const faviconSvg = badgeSvg({ size: 512, badgeRatio: 0.86, withNotches: false, withBg: true });
  await sharp(Buffer.from(faviconSvg)).resize(48, 48).png().toFile(path.join(ASSETS_DIR, "favicon.png"));

  // Splash — transparent bg (expo overlays app.json's splash.backgroundColor), badge + wordmark.
  await sharp(Buffer.from(splashSvg(1024))).png().toFile(path.join(ASSETS_DIR, "splash.png"));

  console.log("Assets gerados em", ASSETS_DIR);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
