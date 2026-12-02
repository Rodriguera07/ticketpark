import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { TicketSegmentedControl } from "@/presentation/components/ticket/TicketSegmentedControl";
import { VehicleType } from "@/domain/entities/Ticket";
import { formatDurationMinutes, parseCurrencyInput, sanitizeCurrencyInput } from "@/shared/utils/formatters";

type SimulationMode = "period" | "hourly";
type HourlyUnit = "hour" | "minute";

function sanitizeIntInput(text: string): string {
  return text.replace(/\D/g, "").slice(0, 4);
}

interface PermanenceSimulatorCardProps {
  carPeriodRate: number;
  motorcyclePeriodRate: number;
  periodDurationMinutes: number;
}

/**
 * Calculadora de orçamento no Painel — não usa o billingMode ativo em
 * Ajustes, porque o operador precisa cotar as duas formas (diária fechada
 * e hora/minuto avulsos) independente de qual modelo está configurado hoje.
 * Por período reaproveita a tarifa de período já cadastrada (carPeriodRate/
 * motorcyclePeriodRate, independente da tarifa por hora); por hora/minuto o
 * valor é digitado na hora, já que esse modelo pode não ter tarifa salva.
 */
export function PermanenceSimulatorCard({
  carPeriodRate,
  motorcyclePeriodRate,
  periodDurationMinutes,
}: PermanenceSimulatorCardProps) {
  const [mode, setMode] = useState<SimulationMode>("period");

  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [periodsInput, setPeriodsInput] = useState("1");
  const periods = Math.max(0, parseInt(periodsInput, 10) || 0);
  const periodRate = vehicleType === "car" ? carPeriodRate : motorcyclePeriodRate;
  const periodTotal = periodRate * periods;
  const periodLabel = formatDurationMinutes(periodDurationMinutes);

  const [hourlyUnit, setHourlyUnit] = useState<HourlyUnit>("hour");
  const [hourlyRateInput, setHourlyRateInput] = useState("");
  const [hourlyQtyInput, setHourlyQtyInput] = useState("1");
  const hourlyRate = parseCurrencyInput(hourlyRateInput);
  const hourlyQty = Math.max(0, parseInt(hourlyQtyInput, 10) || 0);
  const hourlyTotal = hourlyRate * hourlyQty;
  const hourlyUnitLabel = hourlyUnit === "hour" ? "hora" : "minuto";
  const hourlyUnitLabelPlural = hourlyUnit === "hour" ? "horas" : "minutos";

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Simular permanência</Text>

      <TicketSegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { value: "period", label: "Por período" },
          { value: "hourly", label: "Por hora/min" },
        ]}
      />

      {mode === "period" ? (
        <View style={styles.section}>
          <TicketSegmentedControl
            value={vehicleType}
            onChange={setVehicleType}
            options={[
              { value: "car", label: "Carro" },
              { value: "motorcycle", label: "Moto" },
            ]}
          />

          <View style={styles.row}>
            <Text style={styles.rowKey}>Valor do período ({periodLabel})</Text>
            <Text style={styles.rowValue}>{CURRENCY_FORMATTER.format(periodRate)}</Text>
          </View>

          <View style={styles.inputBlock}>
            <Text style={styles.inputLabel}>Quantos períodos/dias?</Text>
            <TextInput
              value={periodsInput}
              onChangeText={(text) => setPeriodsInput(sanitizeIntInput(text))}
              keyboardType="number-pad"
              style={styles.input}
            />
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalKey}>Total estimado</Text>
            <Text style={styles.totalValue}>{CURRENCY_FORMATTER.format(periodTotal)}</Text>
          </View>
          {periods > 0 && (
            <Text style={styles.breakdownHint}>
              {periods} × {CURRENCY_FORMATTER.format(periodRate)} = {CURRENCY_FORMATTER.format(periodTotal)}
            </Text>
          )}
        </View>
      ) : (
        <View style={styles.section}>
          <TicketSegmentedControl
            value={hourlyUnit}
            onChange={setHourlyUnit}
            options={[
              { value: "hour", label: "Por hora" },
              { value: "minute", label: "Por minuto" },
            ]}
          />

          <View style={styles.inputBlock}>
            <Text style={styles.inputLabel}>Valor por {hourlyUnitLabel} (R$)</Text>
            <TextInput
              value={hourlyRateInput}
              onChangeText={(text) => setHourlyRateInput(sanitizeCurrencyInput(text))}
              keyboardType="decimal-pad"
              placeholder="0,00"
              placeholderTextColor={ticketColors.textFaint}
              style={styles.input}
            />
          </View>

          <View style={styles.inputBlock}>
            <Text style={styles.inputLabel}>Quantas {hourlyUnitLabelPlural}?</Text>
            <TextInput
              value={hourlyQtyInput}
              onChangeText={(text) => setHourlyQtyInput(sanitizeIntInput(text))}
              keyboardType="number-pad"
              style={styles.input}
            />
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalKey}>Total estimado</Text>
            <Text style={styles.totalValue}>{CURRENCY_FORMATTER.format(hourlyTotal)}</Text>
          </View>
          {hourlyQty > 0 && hourlyRate > 0 && (
            <Text style={styles.breakdownHint}>
              {hourlyQty} {hourlyUnit === "hour" ? "h" : "min"} × {CURRENCY_FORMATTER.format(hourlyRate)} ={" "}
              {CURRENCY_FORMATTER.format(hourlyTotal)}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ticketColors.card,
    borderRadius: radius.lg,
    padding: 22,
    gap: 16,
    ...cardShadow,
  },
  title: {
    fontSize: 16,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  section: {
    gap: 14,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rowKey: {
    fontSize: 13,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textFaint,
    flexShrink: 1,
    paddingRight: 8,
  },
  rowValue: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  inputBlock: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12.5,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textFaint,
  },
  input: {
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.inputBackground,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: ticketColors.line,
  },
  totalKey: {
    fontSize: 12,
    fontFamily: fontFamily("bold"),
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: ticketColors.textFaint,
  },
  totalValue: {
    fontSize: 20,
    fontFamily: fontFamily("bold"),
    color: ticketColors.accent,
  },
  breakdownHint: {
    fontSize: 11.5,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
    marginTop: -6,
  },
});
