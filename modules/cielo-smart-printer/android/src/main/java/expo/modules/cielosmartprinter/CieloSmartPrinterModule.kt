package expo.modules.cielosmartprinter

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

      // Sem tamanho/fonte fixos de propósito: o padrão da maquininha (monoespaçada,
      // pequena) casa com as 32 colunas do texto e é o visual aprovado do comprovante.
      // Fixar o tamanho (28) fazia a data quebrar de linha e o texto sair enorme.
      val attributes = emptyMap<String, Int>()

      PrinterManager(context).printText(
        text,
        attributes,
        object : PrinterListener {
          override fun onPrintSuccess() {
            promise.resolve(true)
          }

          override fun onError(e: Throwable?) {
            promise.reject(PrintFailedException(e?.message ?: "Falha ao imprimir na maquininha.", e))
          }

          override fun onWithoutPaper() {
            promise.reject(WithoutPaperException())
          }
        }
      )
    }
  }
}
