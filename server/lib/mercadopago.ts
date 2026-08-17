import { PLAN_TABLE, PlanId, isPlanId } from "./plans";

export type CheckoutMethod = "card" | "pix";
export type PaymentStatus = "pending" | "approved" | "failed";

const MERCADOPAGO_BASE_URL = "https://api.mercadopago.com";

// Status da Mercado Pago que indicam pagamento efetivamente recebido /
// definitivamente não recebido. O resto ("pending", "in_process",
// "authorized") fica como pendente.
const APPROVED_STATUSES = new Set(["approved"]);
const FAILED_STATUSES = new Set(["rejected", "cancelled", "refunded", "charged_back"]);

function getAccessToken(): string {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) {
    throw new Error("Configuração do gateway ausente no servidor (MERCADOPAGO_ACCESS_TOKEN).");
  }
  return token;
}

async function mpFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${MERCADOPAGO_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAccessToken()}`,
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Falha ao comunicar com o Mercado Pago (HTTP ${response.status}): ${body.slice(0, 300)}`);
  }

  return response.json() as Promise<T>;
}

function identificationFor(cpfCnpjDigits: string): { type: "CPF" | "CNPJ"; number: string } {
  return { type: cpfCnpjDigits.length > 11 ? "CNPJ" : "CPF", number: cpfCnpjDigits };
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") || parts[0] };
}

// VERCEL_URL é injetada automaticamente pela Vercel em toda deployment (sem
// precisar configurar nada) — usada aqui só para o Mercado Pago saber pra
// onde mandar a notificação de status de cada pagamento.
function getNotificationUrl(): string | undefined {
  return process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}/api/webhook` : undefined;
}

interface MercadoPagoPaymentResponse {
  id: number;
  status: string;
  transaction_amount: number;
  external_reference: string | null;
  date_of_expiration?: string | null;
  metadata?: { plan_id?: string } | null;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
}

export interface GatewayPayment {
  id: string;
  status: string;
  value: number;
  externalReference: string | null;
  // Plano gravado como metadata na criação da cobrança e ecoado de volta
  // pelo Mercado Pago — null se a cobrança foi criada antes desse campo
  // existir, ou se vier adulterado/desconhecido.
  planId: PlanId | null;
}

export interface PixQrCode {
  encodedImage: string;
  payload: string;
  expirationDate: string;
}

export interface ChargeResult {
  chargeId: string;
  invoiceUrl: string;
  pix: PixQrCode | null;
}

function toGatewayPayment(payment: MercadoPagoPaymentResponse): GatewayPayment {
  const rawPlanId = payment.metadata?.plan_id;
  return {
    id: String(payment.id),
    status: payment.status,
    value: payment.transaction_amount,
    externalReference: payment.external_reference,
    planId: isPlanId(rawPlanId) ? rawPlanId : null,
  };
}

/** Cobrança PIX dedicada por checkout — mesmo modelo de antes (nunca um link reutilizável), agora via Mercado Pago. */
export async function createPixCharge(params: {
  accountId: string;
  planId: PlanId;
  payerName: string;
  payerCpfCnpj: string;
  payerEmail: string;
}): Promise<ChargeResult> {
  const { firstName, lastName } = splitName(params.payerName);
  const plan = PLAN_TABLE[params.planId];

  const payment = await mpFetch<MercadoPagoPaymentResponse>("/v1/payments", {
    method: "POST",
    headers: { "X-Idempotency-Key": `${params.accountId}-${Date.now()}` },
    body: JSON.stringify({
      transaction_amount: plan.price,
      description: `Assinatura ${plan.label} Go Ticket Park`,
      payment_method_id: "pix",
      external_reference: params.accountId,
      notification_url: getNotificationUrl(),
      metadata: { plan_id: params.planId },
      payer: {
        email: params.payerEmail,
        first_name: firstName,
        last_name: lastName,
        identification: identificationFor(params.payerCpfCnpj),
      },
    }),
  });

  const txData = payment.point_of_interaction?.transaction_data;
  if (!txData?.qr_code || !txData.qr_code_base64) {
    throw new Error("O Mercado Pago não retornou o QR Code do PIX.");
  }

  return {
    chargeId: String(payment.id),
    invoiceUrl: txData.ticket_url ?? "",
    pix: {
      payload: txData.qr_code,
      encodedImage: txData.qr_code_base64,
      expirationDate: payment.date_of_expiration ?? "",
    },
  };
}

/** Cobrança no cartão a partir de um token gerado no cliente (ver CardTokenClient) — o número do cartão nunca passa pelo nosso servidor. */
export async function createCardCharge(params: {
  accountId: string;
  planId: PlanId;
  payerName: string;
  payerCpfCnpj: string;
  payerEmail: string;
  cardToken: string;
  paymentMethodId: string;
  installments: number;
}): Promise<ChargeResult> {
  const plan = PLAN_TABLE[params.planId];

  const payment = await mpFetch<MercadoPagoPaymentResponse>("/v1/payments", {
    method: "POST",
    headers: { "X-Idempotency-Key": `${params.accountId}-${Date.now()}` },
    body: JSON.stringify({
      transaction_amount: plan.price,
      token: params.cardToken,
      description: `Assinatura ${plan.label} Go Ticket Park`,
      installments: params.installments,
      payment_method_id: params.paymentMethodId,
      external_reference: params.accountId,
      notification_url: getNotificationUrl(),
      metadata: { plan_id: params.planId },
      payer: {
        email: params.payerEmail,
        identification: identificationFor(params.payerCpfCnpj),
      },
    }),
  });

  return { chargeId: String(payment.id), invoiceUrl: "", pix: null };
}

export async function getPaymentById(chargeId: string): Promise<GatewayPayment> {
  const payment = await mpFetch<MercadoPagoPaymentResponse>(`/v1/payments/${chargeId}`);
  return toGatewayPayment(payment);
}

export function derivePaymentStatus(payment: GatewayPayment): PaymentStatus {
  if (APPROVED_STATUSES.has(payment.status)) return "approved";
  if (FAILED_STATUSES.has(payment.status)) return "failed";
  return "pending";
}
