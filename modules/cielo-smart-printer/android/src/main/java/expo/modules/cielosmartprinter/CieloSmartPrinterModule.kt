package expo.modules.cielosmartprinter

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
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

private const val PAPER_WIDTH_PX = 384 // bobina de 58mm
private const val MIN_COLUMNS = 32
private const val FEED_LINES = 2
private const val TEXT_SCALE = 0.88f

/** Desenha o texto monoespaçado em negrito, preto sobre branco, ocupando toda a largura da bobina. */
private fun renderReceiptBitmap(text: String): Bitmap {
  val lines = text.replace("\r", "").trimEnd().split("\n")
  val paint = Paint().apply {
    // Sem anti-aliasing: térmica só tem preto/branco, cinza vira "apagado".
    isAntiAlias = false
    style = Paint.Style.FILL_AND_STROKE
    color = Color.BLACK
    typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
    isFakeBoldText = true
  }

  val columns = maxOf(MIN_COLUMNS, lines.maxOf { it.length })
  paint.textSize = 20f
  val advance = paint.measureText("M").coerceAtLeast(1f)
  // Mantém margens de segurança para a cabeça térmica sem deixar as letras pequenas.
  paint.textSize = (20f * PAPER_WIDTH_PX * TEXT_SCALE / (advance * columns)).coerceIn(10f, 30f)
  paint.strokeWidth = paint.textSize * 0.09f
  // Mede de novo no tamanho final (o avanço não escala de forma exatamente linear) e centraliza o bloco.
  val offsetX = (PAPER_WIDTH_PX - paint.measureText("M".repeat(columns))) / 2f

  val metrics = paint.fontMetrics
  val lineHeight = metrics.descent - metrics.ascent + 1f
  val height = (lineHeight * (lines.size + FEED_LINES)).toInt() + 8

  val bitmap = Bitmap.createBitmap(PAPER_WIDTH_PX, height, Bitmap.Config.ARGB_8888)
  val canvas = Canvas(bitmap)
  canvas.drawColor(Color.WHITE)
  var y = 4f - metrics.ascent
  for (line in lines) {
    canvas.drawText(line, offsetX.coerceAtLeast(0f), y, paint)
    y += lineHeight
  }
  return bitmap
}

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

      val listener = object : PrinterListener {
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

      val manager = PrinterManager(context)
      val bitmap = try {
        renderReceiptBitmap(text)
      } catch (e: Throwable) {
        null
      }

      if (bitmap != null) {
        // Imagem 1-bit-like (preto puro no branco), negrito, largura exata da bobina: o tamanho e
        // o peso da letra ficam sob nosso controle, em vez de depender da fonte padrão da LIO.
        manager.printImage(bitmap, mapOf(PrinterAttributes.KEY_ALIGN to PrinterAttributes.VAL_ALIGN_LEFT), listener)
      } else {
        manager.printText(
          text,
          mapOf(
            PrinterAttributes.KEY_ALIGN to PrinterAttributes.VAL_ALIGN_LEFT,
            PrinterAttributes.KEY_TEXT_SIZE to 20
          ),
          listener
        )
      }
    }
  }
}
