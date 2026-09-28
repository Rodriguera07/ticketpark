import { requireOptionalNativeModule } from "expo-modules-core";

export interface CieloSmartPrinterNativeModule {
  /** Imprime via cielo.sdk.printer.PrinterManager (SDK nativo, sem deep-link). Rejeita se a maquininha
   * recusar (sem papel) ou se o serviço da LIO não puder ser vinculado (ex: não é um terminal Cielo Smart). */
  printReceipt(text: string): Promise<boolean>;
}

/**
 * `null` em qualquer plataforma/dispositivo sem o serviço nativo da LIO disponível (iOS, web, ou um
 * Android comum) — nunca lança, então é seguro chamar isso incondicionalmente e tratar `null` como
 * "usar o fallback de impressão padrão do sistema".
 */
export default requireOptionalNativeModule<CieloSmartPrinterNativeModule>("CieloSmartPrinter");

export interface CieloSmartCheckoutResult {
  orderId: string;
  authCode: string | null;
  cieloCode: string | null;
  brand: string | null;
  paidAmountCents: number;
}

export interface CieloSmartPaymentNativeModule {
  /** Cobra via cielo.sdk.order.OrderManager (SDK nativo, sem deep-link). Só resolve quando a
   * maquininha confirma o pagamento; rejeita em caso de recusa, cancelamento ou erro — nunca
   * "sucesso otimista". `paymentCode` é o nome de uma constante de cielo.sdk.order.payment.PaymentCode
   * (ex: "CREDITO_AVISTA", "DEBITO_AVISTA", "PIX"). */
  checkoutOrder(
    orderId: string,
    amountCents: number,
    paymentCode: string,
    clientId: string,
    accessToken: string
  ): Promise<CieloSmartCheckoutResult>;
}

export const CieloSmartPaymentNativeModule =
  requireOptionalNativeModule<CieloSmartPaymentNativeModule>("CieloSmartPayment");
