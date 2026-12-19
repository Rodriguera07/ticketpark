// Script único de recuperação: lista reservas de veículos agendadas para
// dezembro/2026 no banco Upstash ANTIGO (pleased-coral-78384), que ficou
// bloqueado por limite de plano. Lê direto das credenciais antigas
// (passadas via env vars OLD_UPSTASH_REDIS_REST_URL/TOKEN) para não mexer
// na configuração atual do servidor (que já aponta pro banco novo).
const { Redis } = require("@upstash/redis");

const url = process.env.OLD_UPSTASH_REDIS_REST_URL;
const token = process.env.OLD_UPSTASH_REDIS_REST_TOKEN;

if (!url || !token) {
  console.error("Defina OLD_UPSTASH_REDIS_REST_URL e OLD_UPSTASH_REDIS_REST_TOKEN antes de rodar.");
  process.exit(1);
}

const redis = new Redis({ url, token });

async function main() {
  let cursor = "0";
  const reservationKeys = [];
  do {
    const [next, keys] = await redis.scan(cursor, {
      match: "ticketpark:reservations:*",
      count: 200,
    });
    cursor = next;
    for (const k of keys) {
      if (!k.endsWith(":version")) reservationKeys.push(k);
    }
  } while (cursor !== "0");

  console.error(`Encontradas ${reservationKeys.length} contas com reservas.`);

  const results = [];
  for (const key of reservationKeys) {
    const accountId = key.replace("ticketpark:reservations:", "");
    const reservations = (await redis.get(key)) || [];
    const decemberOnes = (Array.isArray(reservations) ? reservations : []).filter(
      (r) => typeof r?.scheduledDate === "string" && r.scheduledDate.startsWith("2026-12")
    );
    if (decemberOnes.length === 0) continue;

    const email = (await redis.get(`ticketpark:account-id:${accountId}`)) || "(e-mail não encontrado)";
    for (const r of decemberOnes) {
      results.push({
        email,
        accountId,
        plate: r.plate,
        vehicleModel: r.vehicleModel || "",
        vehicleType: r.vehicleType || "",
        scheduledDate: r.scheduledDate,
        createdAt: r.createdAt,
      });
    }
  }

  results.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  console.log(JSON.stringify(results, null, 2));
  console.error(`\nTotal de reservas em dezembro/2026: ${results.length}`);
}

main().catch((err) => {
  console.error("Erro:", err);
  process.exit(1);
});
