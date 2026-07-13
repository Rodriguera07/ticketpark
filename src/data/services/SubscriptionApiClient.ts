import { Subscription } from "@/domain/entities/Subscription";
import { authHeaders } from "@/data/services/authToken";

/**
 * Fala apenas com o backend próprio (ver /server). O app nunca decide
 * sozinho se a assinatura está ativa — só exibe o que o servidor calculou,
 * depois de reverificar o pagamento com o Mercado Pago do lado de lá.
 */
export class SubscriptionApiClient {
  constructor(private readonly apiBaseUrl: string | undefined = process.env.EXPO_PUBLIC_PAYMENT_API_URL) {}

  async getStatus(accountId: string): Promise<Subscription> {
    if (!this.apiBaseUrl) {
      throw new Error("Servidor de pagamento não configurado (EXPO_PUBLIC_PAYMENT_API_URL ausente).");
    }

    const response = await fetch(
      `${this.apiBaseUrl}/api/subscription-status?accountId=${encodeURIComponent(accountId)}`,
      { headers: await authHeaders() }
    );
    if (!response.ok) {
      throw new Error("Não foi possível consultar o status da assinatura agora.");
    }

    const data = (await response.json()) as { subscription: Subscription };
    return data.subscription;
  }

  async activate(accountId: string, chargeId: string): Promise<Subscription> {
    if (!this.apiBaseUrl) {
      throw new Error("Servidor de pagamento não configurado (EXPO_PUBLIC_PAYMENT_API_URL ausente).");
    }

    const response = await fetch(`${this.apiBaseUrl}/api/activate-subscription`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ accountId, chargeId }),
    });

    if (!response.ok) {
      const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errorBody?.error ?? "Não foi possível ativar a assinatura agora.");
    }

    const data = (await response.json()) as { subscription: Subscription };
    return data.subscription;
  }
}
