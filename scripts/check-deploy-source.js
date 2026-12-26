const { execFileSync } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

// O deploy sai desta pasta, não do GitHub. Em 26/12/2026 uma cópia atrasada foi
// publicada por cima da versão atual (layout e preços antigos voltaram). Por
// isso só deixa publicar código idêntico ao origin/main.
function assertDeployable() {
  git("fetch", "origin", "main");
  const behind = Number(git("rev-list", "--count", "HEAD..origin/main"));
  const ahead = Number(git("rev-list", "--count", "origin/main..HEAD"));
  const dirty = git("status", "--porcelain", "--untracked-files=no");
  const problems = [];
  if (behind > 0) problems.push(`faltam ${behind} commit(s) que já estão no GitHub (rode: git pull)`);
  if (ahead > 0) problems.push(`há ${ahead} commit(s) que ainda não estão na main do GitHub`);
  if (dirty) problems.push("há alterações não commitadas");
  if (problems.length > 0) {
    console.error("Deploy cancelado, esta cópia é diferente da main do GitHub:\n- " + problems.join("\n- "));
    process.exit(1);
  }
}

module.exports = { assertDeployable };
if (require.main === module) assertDeployable();
