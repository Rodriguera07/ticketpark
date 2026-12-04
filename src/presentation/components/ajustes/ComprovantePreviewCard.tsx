import { useMemo } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { calculateTicketAmount } from "@/domain/entities/PricingCalculator";
import { buildExitReceiptText } from "@/data/services/PrintService";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";

const SAMPLE_PLATE = "ABC1234";
const SAMPLE_MODEL = "Onix";

/**
 * Pré-visualização do comprovante de saída com os valores de Ajustes ainda
 * não salvos (config aqui é o draft da tela, não o config persistido) —
 * chama buildExitReceiptText/calculateTicketAmount, as MESMAS funções do
 * checkout real, em vez de reimplementar a formatação, pra nunca existir uma
 * segunda versão da lógica de cobrança que possa divergir da de verdade (foi
 * exatamente esse tipo de divergência — hora cobrada como período — que
 * motivou essa amostra existir).
 *
 * A permanência fictícia é sempre base (1ª hora ou período) + tolerância +
 * 65min, pra garantir excedente > 0 nos dois modelos e ilustrar de verdade o
 * toggle "Detalhar o cálculo".
 */
export function ComprovantePreviewCard({ config }: { config: ParkingConfig }) {
  const text = useMemo(() => {
    const baseDurationMinutes = config.billingMode === "hourly" ? 60 : config.periodDurationMinutes;
    const sampleMinutes = Math.max(1, baseDurationMinutes + config.toleranceMinutes + 65);
    const exitTime = new Date();
    const entryTime = new Date(exitTime.getTime() - sampleMinutes * 60000);

    const breakdown = calculateTicketAmount(config, "car", entryTime.toISOString(), exitTime.toISOString());

    return buildExitReceiptText({
      parking: config,
      ticket: {
        plate: SAMPLE_PLATE,
        vehicleModel: SAMPLE_MODEL,
        vehicleType: "car",
        entryTime: entryTime.toISOString(),
        exitTime: exitTime.toISOString(),
        billingMode: breakdown.billingMode,
        baseAmount: breakdown.baseAmount,
        additionalAmount: breakdown.additionalAmount,
        additionalUnits: breakdown.additionalUnits,
        amount: breakdown.totalAmount,
        // Amostra ilustrativa, sem saída de verdade — nenhuma forma de
        // pagamento informada, então a linha "Pagamento" não aparece.
        paymentMethod: null,
        chargedViaCieloTerminal: false,
      },
    });
  }, [config]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Amostra do comprovante</Text>
      <Text style={styles.caption}>
        Veículo fictício, só pra mostrar como o comprovante de saída fica com as opções acima. Atualiza conforme você edita.
      </Text>
      <View style={styles.paper}>
        <Text style={styles.paperText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  caption: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  paper: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: ticketColors.inputBorder,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  paperText: {
    fontFamily: Platform.OS === "web" ? ("Courier New, Courier, monospace" as const) : "Courier",
    fontSize: 12,
    lineHeight: 16,
    color: "#000000",
  },
});
