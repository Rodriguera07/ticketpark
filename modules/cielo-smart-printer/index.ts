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
