import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { VehicleType } from "@/domain/entities/Ticket";
import { calculateTicketAmount, PricingConfigInput } from "@/domain/entities/PricingCalculator";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { TicketSegmentedControl } from "@/presentation/components/ticket/TicketSegmentedControl";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDurationBadge } from "@/shared/utils/formatters";

const NOTCH_SIZE = 24;
const SIM_ENTRY = new Date(2024, 0, 1, 0, 0, 0).toISOString();

const DURATION_PRESETS: { label: string; minutes: number }[] = [
  { label: "30 min", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "3h", minutes: 180 },
  { label: "6h", minutes: 360 },
  { label: "12h", minutes: 720 },
  { label: "24h", minutes: 1440 },
  { label: "3 dias", minutes: 4320 },
  { label: "7 dias", minutes: 10080 },
];

function sanitizeMinutesInput(text: string): string {
  return text.replace(/\D/g, "").slice(0, 5);
}

interface ReceiptSimulatorProps {
  parking: Pick<
    ParkingConfig,
    "name" | "cnpj" | "address" | "footerMessage" | "showCnpjOnReceipt" | "showAddressOnReceipt" | "showBreakdownOnReceipt"
  >;
  pricing: PricingConfigInput;
}

export function ReceiptSimulator({ parking, pricing }: ReceiptSimulatorProps) {
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [minutesInput, setMinutesInput] = useState("90");

  const simulatedMinutes = parseInt(minutesInput, 10) || 0;

  const breakdown = useMemo(() => {
    const exit = new Date(new Date(SIM_ENTRY).getTime() + simulatedMinutes * 60000).toISOString();
    return calculateTicketAmount(pricing, vehicleType, SIM_ENTRY, exit);
  }, [pricing, vehicleType, simulatedMinutes]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.headRow}>
        <Text style={styles.eyebrow}>Prévia do comprovante</Text>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.liveLabel}>AO VIVO</Text>
        </View>
      </View>

      <View style={styles.perforationRow}>
        <View style={styles.notchLeft} />
        <View style={styles.dashedLine} />
        <View style={styles.notchRight} />
      </View>

      <View style={styles.ticket}>
        <View style={styles.ticketHead}>
          <Text style={styles.ticketName}>{parking.name || "Estacionamento"}</Text>
          {parking.showAddressOnReceipt && parking.address ? (
            <Text style={styles.ticketMeta}>{parking.address}</Text>
          ) : null}
          {parking.showCnpjOnReceipt && <Text style={styles.ticketMeta}>CNPJ {parking.cnpj}</Text>}
        </View>

        <View style={styles.rule} />

        <View style={styles.row}>
          <Text style={styles.k}>Veículo</Text>
          <Text style={styles.v}>{vehicleType === "car" ? "Carro" : "Moto"}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.k}>Permanência</Text>
          <Text style={styles.v}>{formatDurationBadge(simulatedMinutes)}</Text>
        </View>

        <View style={styles.rule} />

        {parking.showBreakdownOnReceipt && (
          <>
            <View style={styles.row}>
              <Text style={styles.kSmall}>{pricing.billingMode === "hourly" ? "Primeira hora" : "Base do período"}</Text>
              <Text style={styles.vSmall}>{CURRENCY_FORMATTER.format(breakdown.baseAmount)}</Text>
            </View>
            {breakdown.additionalAmount > 0 && (
              <View style={styles.row}>
                <Text style={styles.kSmall}>
                  Excedente ({breakdown.additionalUnits} {pricing.additionalChargeUnit === "hour" ? "h" : "min"})
                </Text>
                <Text style={styles.vSmall}>{CURRENCY_FORMATTER.format(breakdown.additionalAmount)}</Text>
              </View>
            )}
            <View style={styles.rule} />
          </>
        )}

        <View style={styles.totalRow}>
          <Text style={styles.totalK}>Total</Text>
          <Text style={styles.totalV}>{CURRENCY_FORMATTER.format(breakdown.totalAmount)}</Text>
        </View>

        {parking.footerMessage ? <Text style={styles.ticketFooter}>{parking.footerMessage}</Text> : null}
      </View>

      <View style={[styles.perforationRow, styles.perforationBottom]}>
        <View style={styles.notchLeft} />
        <View style={styles.dashedLine} />
        <View style={styles.notchRight} />
      </View>

      <View style={styles.simCard}>
        <View style={styles.simTopRow}>
          <Text style={styles.simLabel}>Simular permanência</Text>
          <TextInput
            value={minutesInput}
            onChangeText={(text) => setMinutesInput(sanitizeMinutesInput(text))}
            keyboardType="number-pad"
            style={styles.simInput}
          />
        </View>

        <View style={styles.presetsRow}>
          {DURATION_PRESETS.map((preset) => {
            const isActive = simulatedMinutes === preset.minutes;
            return (
              <Pressable
                key={preset.label}
                onPress={() => setMinutesInput(String(preset.minutes))}
                style={[styles.presetChip, isActive && styles.presetChipActive]}
              >
                <Text style={[styles.presetLabel, isActive && styles.presetLabelActive]}>{preset.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <TicketSegmentedControl
          value={vehicleType}
          onChange={setVehicleType}
          options={[
            { value: "car", label: "Carro" },
            { value: "motorcycle", label: "Moto" },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 0,
  },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1,
    color: "rgba(244, 239, 226, 0.55)",
    textTransform: "uppercase",
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#3FBF87",
  },
  liveLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#3FBF87",
  },
  perforationRow: {
    height: NOTCH_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  perforationBottom: {
    marginTop: -1,
  },
  dashedLine: {
    flex: 1,
    borderBottomWidth: 1.5,
    borderStyle: "dashed",
    borderColor: ticketColors.inputBorder,
    marginHorizontal: NOTCH_SIZE / 2 + 6,
  },
  notchLeft: {
    position: "absolute",
    left: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: ticketColors.notch,
  },
  notchRight: {
    position: "absolute",
    right: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: ticketColors.notch,
  },
  ticket: {
    backgroundColor: ticketColors.card,
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 8,
  },
  ticketHead: {
    alignItems: "center",
    gap: 2,
    marginBottom: 4,
  },
  ticketName: {
    fontSize: 15,
    fontWeight: "800",
    color: ticketColors.textPrimary,
  },
  ticketMeta: {
    fontSize: 11,
    color: ticketColors.textMuted,
  },
  rule: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: ticketColors.inputBorder,
    marginVertical: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  k: {
    fontSize: 13,
    color: ticketColors.textMuted,
  },
  v: {
    fontSize: 13,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  kSmall: {
    fontSize: 11.5,
    color: ticketColors.textMuted,
  },
  vSmall: {
    fontSize: 11.5,
    fontWeight: "600",
    color: ticketColors.textPrimary,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 2,
    borderTopColor: ticketColors.textPrimary,
  },
  totalK: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: ticketColors.textPrimary,
  },
  totalV: {
    fontSize: 22,
    fontWeight: "800",
    color: ticketColors.textPrimary,
  },
  ticketFooter: {
    fontSize: 11,
    color: ticketColors.textMuted,
    textAlign: "center",
    marginTop: 8,
  },
  simCard: {
    backgroundColor: "rgba(244, 239, 226, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(244, 239, 226, 0.12)",
    borderRadius: 16,
    padding: 14,
    gap: 12,
    marginTop: 14,
  },
  simTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  simLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "rgba(244, 239, 226, 0.7)",
  },
  simInput: {
    width: 72,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "rgba(244, 239, 226, 0.2)",
    color: "#F5F5F0",
    fontWeight: "700",
    fontSize: 13,
    textAlign: "center",
  },
  presetsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  presetChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(244, 239, 226, 0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  presetChipActive: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(244, 239, 226, 0.7)",
  },
  presetLabelActive: {
    color: ticketColors.accentText,
  },
});
