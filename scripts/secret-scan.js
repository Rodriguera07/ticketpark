#!/usr/bin/env node
/**
 * "GitGuard" local: varre as linhas ADICIONADAS no commit (git diff --cached)
 * atrás de segredos antes que eles entrem no histórico — depois de commitado,
 * um segredo precisa ser revogado mesmo que apagado. Sem dependências.
 *
 *   node scripts/secret-scan.js            -> escaneia o que está staged (hook de pre-commit)
 *   node scripts/secret-scan.js --all      -> escaneia todos os arquivos versionados
 *
 * Falso positivo? Coloque `secret-scan:ignore` na mesma linha.
 */
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");

const RULES = [
  ["Chave privada (PEM)", /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ["Mercado Pago Access Token", /APP_USR-[0-9]{6,}-[0-9]{6}-[0-9a-f]{20,}-[0-9]+/],
  ["Mercado Pago (token de teste)", /TEST-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/],
  ["AWS Access Key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Google API Key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Google OAuth Client Secret", /\bGOCSPX-[0-9A-Za-z_-]{20,}\b/],
  ["GitHub Token", /\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[0-9A-Za-z_]{30,}\b/],
  ["Slack Token", /\bxox[abprs]-[0-9A-Za-z-]{10,}\b/],
  ["Stripe Secret Key", /\b[sr]k_live_[0-9A-Za-z]{20,}\b/],
  ["Vercel Token", /\bvercel_[0-9A-Za-z]{24,}\b/i],
  ["Resend/SendGrid Key", /\b(?:re_[0-9A-Za-z]{20,}|SG\.[0-9A-Za-z_-]{16,}\.[0-9A-Za-z_-]{16,})\b/],
  ["URL com senha embutida", /\b(?:redis|rediss|postgres|postgresql|mysql|mongodb(?:\+srv)?):\/\/[^\s:@/]+:[^\s@/]{4,}@/],
  ["JWT", /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\b/],
  [
    "Atribuição de segredo",
    /\b(?:SESSION_SECRET|[A-Z_]*(?:SECRET|PASSWORD|PRIVATE_KEY|ACCESS_TOKEN|API_KEY)[A-Z_]*)\s*[:=]\s*["']?(?![\s"'$<{])[A-Za-z0-9+/_\-.=]{16,}["']?/,
  ],
];

// Arquivos que nunca devem entrar no repositório, qualquer que seja o conteúdo.
const FORBIDDEN_FILES = [
  /(^|\/)\.env(\.(?!example$)[^/]+)?$/,
  /\.(pem|p12|pfx|jks|keystore)$/i,
  /(^|\/)(id_rsa|id_ed25519)$/,
  /(^|\/)service-account.*\.json$/i,
  /(^|\/)google-services\.json$/i,
  /(^|\/)\.claude\/settings\.local\.json$/,
];

const SKIP = /(^|\/)(package-lock\.json|node_modules|dist|assets)\//;

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

const scanAll = process.argv.includes("--all");
const findings = [];

const files = (scanAll ? git(["ls-files"]) : git(["diff", "--cached", "--name-only", "--diff-filter=ACMR"]))
  .split("\n")
  .filter(Boolean);

for (const file of files) {
  if (FORBIDDEN_FILES.some((re) => re.test(file))) {
    findings.push({ file, line: 0, rule: "Arquivo que não deve ser versionado", text: file });
  }
}

function scanLine(file, lineNumber, line) {
  if (line.includes("secret-scan:ignore")) return;
  for (const [rule, re] of RULES) {
    if (re.test(line)) findings.push({ file, line: lineNumber, rule, text: line.trim().slice(0, 100) });
  }
}

if (scanAll) {
  for (const file of files) {
    if (SKIP.test(file) || /\.(png|jpg|jpeg|gif|ico|ttf|otf|woff2?|apk|aab|jar|aar|so)$/i.test(file)) continue;
    let content;
    try {
      content = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    content.split("\n").forEach((line, i) => scanLine(file, i + 1, line));
  }
} else {
  const diff = git(["diff", "--cached", "-U0", "--no-color", "--diff-filter=ACMR"]);
  let file = "";
  let lineNumber = 0;
  for (const raw of diff.split("\n")) {
    if (raw.startsWith("+++ b/")) {
      file = raw.slice(6);
    } else if (raw.startsWith("@@")) {
      const m = raw.match(/\+(\d+)/);
      lineNumber = m ? Number(m[1]) - 1 : 0;
    } else if (raw.startsWith("+") && !raw.startsWith("+++")) {
      lineNumber += 1;
      if (!SKIP.test(file)) scanLine(file, lineNumber, raw.slice(1));
    }
  }
}

if (findings.length > 0) {
  console.error("\n\x1b[31m✖ GitGuard: possível segredo detectado — commit bloqueado.\x1b[0m\n");
  for (const f of findings) {
    console.error(`  • ${f.rule}\n    ${f.file}${f.line ? `:${f.line}` : ""}${f.line ? `  →  ${f.text.replace(/[A-Za-z0-9+/_=-]{12,}/g, (t) => t.slice(0, 4) + "…")}` : ""}`);
  }
  console.error(
    "\nTire o segredo do código (use variável de ambiente). Se já foi exposto, REVOGUE/GERE OUTRO.\n" +
      "Falso positivo: adicione `secret-scan:ignore` na linha.\n"
  );
  process.exit(1);
}
console.log(`GitGuard: nenhum segredo encontrado (${files.length} arquivo(s) verificado(s)).`);
