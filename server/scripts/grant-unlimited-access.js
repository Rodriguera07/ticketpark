// Script pontual: concede assinatura vitalícia (expiresAt: null) a uma conta.
// Uso: node scripts/grant-unlimited-access.js <email>
const fs = require("fs");
const path = require("path");

const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

const { Redis } = require("@upstash/redis");

const email = process.argv[2];
if (!email) {
  console.error("Uso: node scripts/grant-unlimited-access.js <email>");
  process.exit(1);
}

async function main() {
  const redis = Redis.fromEnv();
  const accountKey = `ticketpark:account:${email.trim().toLowerCase()}`;
  const account = await redis.get(accountKey);

  if (!account) {
    console.error(`Nenhuma conta encontrada para ${email}. A pessoa precisa se cadastrar no app antes.`);
    process.exit(1);
  }

  const subscriptionKey = `ticketpark:subscription:${account.id}`;
  const record = {
    isActive: true,
    planId: "monthly",
    activatedAt: new Date().toISOString(),
    expiresAt: null,
  };

  await redis.set(subscriptionKey, record);
  console.log(`Acesso ilimitado concedido para ${email} (accountId: ${account.id}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
