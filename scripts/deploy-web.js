const { execFileSync } = require("node:child_process");
const { writeFileSync } = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");

execFileSync("npx", ["expo", "export", "--platform", "web"], { cwd: root, stdio: "inherit", shell: true });

// A Vercel ignora por padrão qualquer diretório chamado node_modules no
// upload. O export do Expo espelha o caminho de origem dos ícones em
// assets/node_modules/@expo/..., então sem isso as fontes de ícone (Ionicons
// etc.) somem em produção (404) mesmo existindo localmente.
writeFileSync(path.join(dist, ".vercelignore"), "!assets/node_modules\n!assets/node_modules/**\n");

execFileSync("npx", ["vercel", "--prod", "--yes"], { cwd: dist, stdio: "inherit", shell: true });
