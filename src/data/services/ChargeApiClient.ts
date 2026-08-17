import { CheckoutMethod } from "@/shared/constants/payments";
import { PlanId } from "@/domain/entities/Subscription";
import { authHeaders } from "@/data/services/authToken";

export type ChargeStatus = "pending" | "approved" | "failed";

export interface PixChargeInfo {
  encodedImage: string;
  payload: string;
  expirationDate: string;
}

export interface Charge {
  chargeId: string;
  invoiceUrl: string;
  pix: PixChargeInfo | null;
}

/**
 * Fala apenas com o backend próprio (ver /server) — nunca diretamente com a
 * API de pagamentos do Mercado Pago (a única exceção é a tokenização do
 * cartão, ver CardTokenClient, que usa a Public Key). Cada checkout gera uma
 * cobrança dedicada (não um link reutilizável), então o status consultado
 * aqui é sempre exato para o pagamento em questão.
 */
export class ChargeApiClient {
  constructor(private readonly apiBaseUrl: string | undefined = process.env.EXPO_PUBLIC_PAYMENT_API_URL) {}

  private requireBaseUrl(): string {
    if (!this.apiBaseUrl) {
      throw new Error("Servidor de pagamento não configurado (EXPO_PUBLIC_PAYMENT_API_URL ausente).");
    }
    return this.apiBaseUrl;
  }

  async createCharge(params: {
    accountId: string;
    planId: PlanId;
    method: CheckoutMethod;
    payerName: string;
    payerCpfCnpj: string;
    payerEmail: string;
    card?: { token: string; paymentMethodId: string; installments: number };
  }): Promise<Charge> {
    const response = await fetch(`${this.requireBaseUrl()}/api/create-charge`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errorBody?.error ?? "Não foi possível iniciar a cobrança agora.");
    }

    return response.json() as Promise<Charge>;
  }

  async checkStatus(chargeId: string, accountId: string): Promise<ChargeStatus> {
    const response = await fetch(
      `${this.requireBaseUrl()}/api/charge-status?chargeId=${encodeURIComponent(chargeId)}&accountId=${encodeURIComponent(accountId)}`,
      { headers: await authHeaders() }
    );
    if (!response.ok) {
      throw new Error("Não foi possível consultar o status do pagamento agora.");
    }

    const data = (await response.json()) as { status: ChargeStatus };
    return data.status;
  }
}
