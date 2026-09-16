package expo.modules.cielosmartprinter

import cielo.orders.domain.PrinterAttributes
import cielo.sdk.order.PrinterListener
import cielo.sdk.printer.PrinterManager
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private class PrintFailedException(message: String, cause: Throwable? = null) :
  CodedException("ERR_CIELO_PRINT", message, cause)

private class WithoutPaperException :
  CodedException("ERR_CIELO_PRINT_NO_PAPER", "Impressora da maquininha sem papel.", null)

/**
 * Substitui o antigo lio://print (Linking, "atira e reza") pelo cielo.sdk.printer.PrinterManager
 * oficial: printText() só resolve/rejeita quando a maquininha de fato confirma o resultado
 * (onPrintSuccess/onError/onWithoutPaper), em vez de considerar sucesso assim que o deep link abre.
 * Não precisa de Credentials (clientID/accessToken) — só a parte de pagamento do SDK exige isso.
 */
class CieloSmartPrinterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CieloSmartPrinter")

    AsyncFunction("printReceipt") { text: String, promise: expo.modules.kotlin.Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()

      val attributes = mapOf(
        PrinterAttributes.KEY_ALIGN to PrinterAttributes.VAL_ALIGN_LEFT,
        PrinterAttributes.KEY_TEXT_SIZE to 28
      )

      PrinterManager(context).printText(
        text,
        attributes,
        object : PrinterListener {
          override fun onPrintSuccess() {
            promise.resolve(true)
          }

          override fun onError(throwable: Throwable) {
            promise.reject(PrintFailedException(throwable.message ?: "Falha ao imprimir na maquininha.", throwable))
          }

          override fun onWithoutPaper() {
            promise.reject(WithoutPaperException())
          }
        }
      )
    }
  }
}
