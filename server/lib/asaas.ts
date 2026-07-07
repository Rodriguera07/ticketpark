import { getCustomerId, saveCustomerId } from "./customerStore";

export type CheckoutMethod = "card" | "pix";
export type PaymentStatus = "pending" | "approved" | "failed";

export const MONTHLY_PLAN_VALUE = 29.9;

// Status da Asaas que indicam pagamento efetivamente recebido / definitivamente não recebido.
const PAID_STATUSES = new Set(["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"]);
const FAILED_STATUSES = new Set([
  "OVERDUE",
  "REFUNDED",
  "CANCELLED",
  "CHARGEBACK_REQUESTED",
  "CHARGEBACK_DISPUTE",
  "REFUND_REQUESTED",
]);

export function getAsaasBaseUrl(): string {
  return process.env.ASAAS_ENV === "production" ? "https://api.asaas.com/v3" : "https://sandbox.asaas.com/api/v3";
}

function getApiKey(): string {
  const apiKey = process.env.ASAAS_API_KEY;
  if (!apiKey) {
    throw new Error("Configuração do gateway ausente no servidor (ASAAS_API_KEY).");
  }
  return apiKey;
}

async function asaasFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getAsaasBaseUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      access_token: getApiKey(),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Falha ao comunicar com a Asaas (HTTP ${response.status}): ${body.slice(0, 300)}`);
  }

  return response.json() as Promise<T>;
}

interface AsaasCustomerResponse {
  id: string;
}

/**
 * Cria (ou reaproveita) um cliente na Asaas por conta do app, vinculado via
 * externalReference. Isso é o que permite criar uma cobrança dedicada por
 * checkout em vez de reutilizar um Link de Pagamento estático.
 */
export async function findOrCreateCustomer(params: {
  accountId: string;
  name: string;
  cpfCnpj: string;
}): Promise<string> {
  const existing = await getCustomerId(params.accountId);
  if (existing) {
    return existing;
  }

  const customer = await asaasFetch<AsaasCustomerResponse>("/customers", {
    method: "POST",
    body: JSON.stringify({
      name: params.name,
      cpfCnpj: params.cpfCnpj,
      externalReference: params.accountId,
    }),
  });

  await saveCustomerId(params.accountId, customer.id);
  return customer.id;
}

export interface AsaasPayment {
  id: string;
  status: string;
  value: number;
  externalReference: string | null;
  invoiceUrl: string;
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

/** Cobrança dedicada por checkout (nunca um link reutilizável), amarrada à conta via externalReference. */
export async function createCharge(params: {
  accountId: string;
  method: CheckoutMethod;
  payerName: string;
  payerCpfCnpj: string;
}): Promise<ChargeResult> {
  const customerId = await findOrCreateCustomer({
    accountId: params.accountId,
    name: params.payerName,
    cpfCnpj: params.payerCpfCnpj,
  });

  const dueDate = new Date().toISOString().slice(0, 10);

  const payment = await asaasFetch<AsaasPayment>("/payments", {
    method: "POST",
    body: JSON.stringify({
      customer: customerId,
      billingType: params.method === "pix" ? "PIX" : "UNDEFINED",
      value: MONTHLY_PLAN_VALUE,
      dueDate,
      description: "Assinatura mensal TicketPark",
      externalReference: params.accountId,
    }),
  });

  const pix = params.method === "pix" ? await asaasFetch<PixQrCode>(`/payments/${payment.id}/pixQrCode`) : null;

  return { chargeId: payment.id, invoiceUrl: payment.invoiceUrl, pix };
}

export async function getPaymentById(chargeId: string): Promise<AsaasPayment> {
  return asaasFetch<AsaasPayment>(`/payments/${chargeId}`);
}

export function derivePaymentStatus(payment: AsaasPayment): PaymentStatus {
  if (PAID_STATUSES.has(payment.status)) return "approved";
  if (FAILED_STATUSES.has(payment.status)) return "failed";
  return "pending";
}
