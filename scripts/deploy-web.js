const { execFileSync } = require("node:child_process");
const { writeFileSync, mkdirSync } = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");

// Projeto "ticketpark-app" na Vercel (rodrigos-projects-49d47660), alias
// estável https://ticketpark-app.vercel.app.
const VERCEL_PROJECT_ID = "prj_1h37V9FnSv8G2m7UfdWKcTrH8SVD";
const VERCEL_ORG_ID = "team_QfLe6213t020rN9ehPHxRiYG";
const STABLE_ALIAS = "ticketpark-app.vercel.app";

// --clear evita um bug real que já mordeu: o Metro cacheia o bundle
// transformado por arquivo e não invalida quando só o *valor* de uma env var
// EXPO_PUBLIC_ muda (o arquivo fonte fica idêntico) — sem isso, um deploy
// pode ir pro ar com a env var antiga (ou até `undefined`) embutida
// silenciosamente, sem nenhum erro no build.
execFileSync("npx", ["expo", "export", "--platform", "web", "--clear"], { cwd: root, stdio: "inherit", shell: true });

// A Vercel ignora por padrão qualquer diretório chamado node_modules no
// upload. O export do Expo espelha o caminho de origem dos ícones em
// assets/node_modules/@expo/..., então sem isso as fontes de ícone (Ionicons
// etc.) somem em produção (404) mesmo existindo localmente.
writeFileSync(path.join(dist, ".vercelignore"), "!assets/node_modules\n!assets/node_modules/**\n");

// O export do expo-router gera um .html por rota (dist/auth.html,
// dist/checkout.html etc.) — a navegação dentro do app funciona (é só JS
// trocando de tela), mas sem cleanUrls a Vercel só serve esses arquivos no
// caminho literal "/auth.html". Um F5 (carregamento direto do servidor) em
// "/auth" dá 404 porque a Vercel nunca tenta completar com ".html" sozinha.
writeFileSync(path.join(dist, "vercel.json"), JSON.stringify({
    cleanUrls: true,
    // Cabeçalhos de segurança: anti-clickjacking, anti-sniffing de MIME, HSTS,
    // referrer enxuto e recursos sensíveis do navegador desligados.
    headers: [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
    ],
  }));

// expo export recria dist/ do zero a cada vez, apagando o .vercel/project.json
// que vincula ao projeto "ticketpark-app" — sem isso a Vercel cria um projeto
// novo (e vazio) chamado "dist" a cada deploy em vez de atualizar o existente.
mkdirSync(path.join(dist, ".vercel"), { recursive: true });
writeFileSync(
  path.join(dist, ".vercel", "project.json"),
  JSON.stringify({ projectId: VERCEL_PROJECT_ID, orgId: VERCEL_ORG_ID, projectName: "ticketpark-app" })
);

const deployOutput = execFileSync("npx", ["vercel", "--prod", "--yes"], { cwd: dist, encoding: "utf8", shell: true });
process.stdout.write(deployOutput);

// O alias fixo não segue deploys novos sozinho — sem repetir esse comando,
// https://ticketpark-app.vercel.app continuaria servindo o build anterior.
// A saída mistura texto de progresso com um bloco JSON no final; extrai só o JSON.
const jsonBlock = deployOutput.slice(deployOutput.indexOf("{"), deployOutput.lastIndexOf("}") + 1);
const deploymentUrl = JSON.parse(jsonBlock).deployment.url;
execFileSync("npx", ["vercel", "alias", "set", deploymentUrl, STABLE_ALIAS], {
  cwd: dist,
  stdio: "inherit",
  shell: true,
});
