package expo.modules.cielosmartprinter

import cielo.orders.domain.CheckoutRequest
import cielo.orders.domain.Credentials
import cielo.orders.domain.Order
import cielo.sdk.order.OrderManager
import cielo.sdk.order.payment.PaymentCode
import cielo.sdk.order.payment.PaymentError
import cielo.sdk.order.payment.PaymentListener
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private class InvalidPaymentCodeException(code: String) :
  CodedException("ERR_CIELO_PAYMENT_CODE", "Forma de pagamento inválida para a maquininha: $code", null)

private class PaymentCancelledException :
  CodedException("ERR_CIELO_PAYMENT_CANCELLED", "Pagamento cancelado na maquininha.", null)

private class PaymentFailedException(message: String) :
  CodedException("ERR_CIELO_PAYMENT_FAILED", message, null)

/**
 * Cobrança real via cielo.sdk.order.OrderManager (mesmo SDK oficial já vendorizado pra impressão
 * em CieloSmartPrinterModule, com.cielo.lio:order-manager) — checkoutOrder() só resolve quando a
 * maquininha confirma o pagamento de verdade (PaymentListener.onPayment); recusa, cancelamento ou
 * erro rejeitam a promise em vez de deixar o checkout do app seguir em frente. Existe pra fechar o
 * bypass apontado pela certificação da Cielo: antes disso, finalizar um ticket nunca chegava a
 * acionar a maquininha nem validar retorno nenhum (ver TicketsContext.finalizeTicket).
 */
class CieloSmartPaymentModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CieloSmartPayment")

    AsyncFunction("checkoutOrder") {
      orderId: String,
      amountCents: Int,
      paymentCode: String,
      clientId: String,
      accessToken: String,
      promise: expo.modules.kotlin.Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()

      val code = try {
        PaymentCode.valueOf(paymentCode)
      } catch (e: IllegalArgumentException) {
        promise.reject(InvalidPaymentCodeException(paymentCode))
        return@AsyncFunction
      }

      val request = CheckoutRequest.Builder()
        .orderId(orderId)
        .amount(amountCents.toLong())
        .paymentCode(code)
        .installments(1)
        .build()

      val orderManager = OrderManager(Credentials(clientId, accessToken), context)

      orderManager.checkoutOrder(
        request,
        object : PaymentListener {
          override fun onStart() {}

          override fun onPayment(order: Order) {
            val payment = order.payments.lastOrNull()
            promise.resolve(
              mapOf(
                "orderId" to order.id,
                "authCode" to payment?.authCode,
                "cieloCode" to payment?.cieloCode,
                "brand" to payment?.brand,
                "paidAmountCents" to order.paidAmount.toInt()
              )
            )
          }

          override fun onCancel() {
            promise.reject(PaymentCancelledException())
          }

          override fun onError(e: PaymentError) {
            val message = e.description.takeIf { it.isNotBlank() } ?: "Falha ao processar pagamento na maquininha."
            promise.reject(PaymentFailedException(message))
          }
        }
      )
    }
  }
}
