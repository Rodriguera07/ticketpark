import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createCharge } from "../lib/asaas";
import { applyCors } from "../lib/cors";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { accountId, method, payerName, payerCpfCnpj } = (req.body ?? {}) as {
    accountId?: string;
    method?: string;
    payerName?: string;
    payerCpfCnpj?: string;
  };

  if (typeof accountId !== "string" || accountId.length === 0) {
    res.status(400).json({ error: "Parâmetro 'accountId' é obrigatório" });
    return;
  }

  if (method !== "card" && method !== "pix") {
    res.status(400).json({ error: "Parâmetro 'method' deve ser 'card' ou 'pix'" });
    return;
  }

  if (typeof payerName !== "string" || payerName.trim().length < 3) {
    res.status(400).json({ error: "Informe o nome completo do pagador." });
    return;
  }

  const cpfCnpjDigits = (payerCpfCnpj ?? "").replace(/\D/g, "");
  if (cpfCnpjDigits.length !== 11 && cpfCnpjDigits.length !== 14) {
    res.status(400).json({ error: "Informe um CPF ou CNPJ válido." });
    return;
  }

  try {
    const charge = await createCharge({
      accountId,
      method,
      payerName: payerName.trim(),
      payerCpfCnpj: cpfCnpjDigits,
    });
    res.status(200).json(charge);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Erro inesperado ao criar a cobrança." });
  }
}
