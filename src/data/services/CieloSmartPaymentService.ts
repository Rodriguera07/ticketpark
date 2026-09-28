import { CieloSmartCheckoutResult, CieloSmartPaymentNativeModule } from "cielo-smart-printer";
import { PaymentMethod } from "@/domain/entities/Ticket";
import { withTimeout } from "@/data/services/CieloSmartTerminalService";

export type CardPaymentMethod = Exclude<PaymentMethod, "cash">;

const PAYMENT_METHOD_TO_CIELO_CODE: Record<CardPaymentMethod, string> = {
  pix: "PIX",
  credit: "CREDITO_AVISTA",
  debit: "DEBITO_AVISTA",
};

/**
 * Tempo generoso pro operador inserir/aproximar o cartão e o cliente digitar
 * a senha na maquininha — bem maior que o timeout de impressão (8s), que é
 * uma operação instantânea. Sem isso, uma maquininha travada deixaria a
 * Promise pendurada pra sempre em vez de falhar de forma visível.
 */
const NATIVE_PAYMENT_TIMEOUT_MS = 120000;

export class CieloSmartCredentialsMissingError extends Error {
  constructor() {
    super(
      "Credenciais da maquininha Cielo Smart não configuradas (EXPO_PUBLIC_CIELO_CLIENT_ID / EXPO_PUBLIC_CIELO_ACCESS_TOKEN)."
    );
    this.name = "CieloSmartCredentialsMissingError";
  }
}

export class CieloSmartUnavailableError extends Error {
  constructor() {
    super("Integração nativa da maquininha Cielo Smart não disponível neste aparelho.");
    this.name = "CieloSmartUnavailableError";
  }
}

/**
 * O SDK da Cielo (CieloSmartPaymentModule.kt) não expõe nenhum jeito de cancelar um
 * checkoutOrder em andamento — quando esse timeout dispara, a operação continua rodando
 * de verdade na maquininha e pode aprovar o pagamento segundos depois, sem que ninguém
 * mais esteja esperando essa Promise. Por isso NÃO é seguro tratar timeout como "não
 * pagou, pode tentar de novo": se o operador repetir a cobrança, os dois checkoutOrder
 * podem acabar aprovando, cobrando o cliente duas vezes.
 */
export class CieloSmartPaymentTimeoutError extends Error {
  constructor() {
    super(
      "A maquininha não respondeu a tempo. Confira a tela dela antes de tentar de novo — " +
        "o pagamento pode ter sido aprovado mesmo assim, e repetir a cobrança pode debitar o cliente duas vezes."
    );
    this.name = "CieloSmartPaymentTimeoutError";
  }
}

/**
 * Cobra o valor da saída via cielo.sdk.order.OrderManager (SDK nativo oficial, ver
 * CieloSmartPaymentModule.kt) — só resolve quando a maquininha confirma o pagamento de
 * verdade. Chamado por TicketsContext.finalizeTicket antes de liberar o veículo para
 * crédito/débito/Pix: o veículo só é liberado se essa Promise resolver. Dinheiro físico
 * não passa por aqui (não há transação eletrônica pra Cielo confirmar).
 */
export async function chargeCieloSmartPayment(
  orderId: string,
  amountReais: number,
  method: CardPaymentMethod
): Promise<CieloSmartCheckoutResult> {
  if (!CieloSmartPaymentNativeModule) {
    throw new CieloSmartUnavailableError();
  }

  const clientId = process.env.EXPO_PUBLIC_CIELO_CLIENT_ID;
  const accessToken = process.env.EXPO_PUBLIC_CIELO_ACCESS_TOKEN;
  if (!clientId || !accessToken) {
    throw new CieloSmartCredentialsMissingError();
  }

  const amountCents = Math.round(amountReais * 100);
  const paymentCode = PAYMENT_METHOD_TO_CIELO_CODE[method];

  return withTimeout(
    CieloSmartPaymentNativeModule.checkoutOrder(orderId, amountCents, paymentCode, clientId, accessToken),
    NATIVE_PAYMENT_TIMEOUT_MS,
    new CieloSmartPaymentTimeoutError().message
  );
}
