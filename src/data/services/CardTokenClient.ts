const MERCADOPAGO_API_URL = "https://api.mercadopago.com";

export interface TokenizeCardParams {
  cardNumber: string;
  expirationMonth: number;
  expirationYear: number;
  securityCode: string;
  cardholderName: string;
  cardholderCpfCnpj: string;
}

/**
 * Fala direto com a API do Mercado Pago usando a Public Key (nunca o Access
 * Token, que é secreto e fica só no servidor) — o número do cartão sai do
 * app e vai direto pro Mercado Pago, sem passar pelo nosso backend. O token
 * retornado é de uso único e é o que o servidor usa para criar a cobrança.
 */
export class CardTokenClient {
  constructor(private readonly publicKey: string | undefined = process.env.EXPO_PUBLIC_MERCADOPAGO_PUBLIC_KEY) {}

  async tokenize(params: TokenizeCardParams): Promise<string> {
    if (!this.publicKey) {
      throw new Error("Pagamento com cartão não configurado (EXPO_PUBLIC_MERCADOPAGO_PUBLIC_KEY ausente).");
    }

    let response: Response;
    try {
      response = await fetch(`${MERCADOPAGO_API_URL}/v1/card_tokens?public_key=${this.publicKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          card_number: params.cardNumber,
          expiration_month: params.expirationMonth,
          expiration_year: params.expirationYear,
          security_code: params.securityCode,
          cardholder: {
            name: params.cardholderName,
            identification: {
              type: params.cardholderCpfCnpj.length > 11 ? "CNPJ" : "CPF",
              number: params.cardholderCpfCnpj,
            },
          },
        }),
      });
    } catch {
      throw new Error("Não foi possível conectar ao Mercado Pago. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!response.ok || !data?.id) {
      throw new Error(data?.message ?? "Não foi possível validar o cartão. Confira os dados e tente novamente.");
    }

    return data.id;
  }
}
