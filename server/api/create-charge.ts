import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createCardCharge, createPixCharge } from "../lib/mercadopago";
import { applyCors } from "../lib/cors";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { accountId, method, payerName, payerCpfCnpj, payerEmail, card } = (req.body ?? {}) as {
    accountId?: string;
    method?: string;
    payerName?: string;
    payerCpfCnpj?: string;
    payerEmail?: string;
    card?: { token?: string; paymentMethodId?: string; installments?: number };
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

  if (typeof payerEmail !== "string" || !payerEmail.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }

  const cpfCnpjDigits = (payerCpfCnpj ?? "").replace(/\D/g, "");
  if (cpfCnpjDigits.length !== 11 && cpfCnpjDigits.length !== 14) {
    res.status(400).json({ error: "Informe um CPF ou CNPJ válido." });
    return;
  }

  if (
    method === "card" &&
    (typeof card?.token !== "string" ||
      card.token.length === 0 ||
      typeof card.paymentMethodId !== "string" ||
      card.paymentMethodId.length === 0 ||
      typeof card.installments !== "number")
  ) {
    res.status(400).json({ error: "Dados do cartão incompletos." });
    return;
  }

  try {
    const charge =
      method === "pix"
        ? await createPixCharge({
            accountId,
            payerName: payerName.trim(),
            payerCpfCnpj: cpfCnpjDigits,
            payerEmail,
          })
        : await createCardCharge({
            accountId,
            payerName: payerName.trim(),
            payerCpfCnpj: cpfCnpjDigits,
            payerEmail,
            cardToken: card!.token!,
            paymentMethodId: card!.paymentMethodId!,
            installments: card!.installments!,
          });

    res.status(200).json(charge);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Erro inesperado ao criar a cobrança." });
  }
}
