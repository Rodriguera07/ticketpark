import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { TicketSegmentedControl } from "@/presentation/components/ticket/TicketSegmentedControl";
import { Stepper } from "@/presentation/components/ui/Stepper";
import { VehicleType } from "@/domain/entities/Ticket";
import { formatDurationMinutes, parseCurrencyInput, sanitizeCurrencyInput } from "@/shared/utils/formatters";

type SimulationMode = "period" | "hourly";
type HourlyUnit = "hour" | "minute";

interface PermanenceSimulatorCardProps {
  carPeriodRate: number;
  motorcyclePeriodRate: number;
  periodDurationMinutes: number;
  carRate: number;
  motorcycleRate: number;
}

/**
 * Calculadora de orçamento no Painel — não usa o billingMode ativo em
 * Ajustes, porque o operador precisa cotar as duas formas (diária fechada
 * e hora/minuto avulsos) independente de qual modelo está configurado hoje.
 * Por período reaproveita a tarifa de período já cadastrada (carPeriodRate/
 * motorcyclePeriodRate, independente da tarifa por hora); por hora o valor
 * também é um campo livre (o operador pode cotar qualquer cenário), mas
 * mostra a tarifa por hora configurada como referência (carRate/
 * motorcycleRate) — antes não exibia nada, então um valor digitado de
 * cabeça podia divergir silenciosamente do que está em Ajustes. Por minuto
 * continua livre: não existe uma tarifa "por minuto" cadastrada no sistema.
 */
export function PermanenceSimulatorCard({
  carPeriodRate,
  motorcyclePeriodRate,
  periodDurationMinutes,
  carRate,
  motorcycleRate,
}: PermanenceSimulatorCardProps) {
  const [mode, setMode] = useState<SimulationMode>("period");

  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [periods, setPeriods] = useState(1);
  const periodRate = vehicleType === "car" ? carPeriodRate : motorcyclePeriodRate;
  const periodTotal = periodRate * periods;
  const periodLabel = formatDurationMinutes(periodDurationMinutes);

  const [hourlyUnit, setHourlyUnit] = useState<HourlyUnit>("hour");
  const [hourlyRateInput, setHourlyRateInput] = useState("");
  const [hourlyQty, setHourlyQty] = useState(1);
  const hourlyRate = parseCurrencyInput(hourlyRateInput);
  const hourlyTotal = hourlyRate * hourlyQty;
  const hourlyUnitLabel = hourlyUnit === "hour" ? "hora" : "minuto";
  const hourlyUnitLabelPlural = hourlyUnit === "hour" ? "horas" : "minutos";
  const configuredHourlyRate = vehicleType === "car" ? carRate : motorcycleRate;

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
            <Stepper value={periods} onChange={setPeriods} min={0} max={30} accessibilityLabel="quantidade de períodos" />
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
            value={vehicleType}
            onChange={setVehicleType}
            options={[
              { value: "car", label: "Carro" },
              { value: "motorcycle", label: "Moto" },
            ]}
          />

          <TicketSegmentedControl
            value={hourlyUnit}
            onChange={setHourlyUnit}
            options={[
              { value: "hour", label: "Por hora" },
              { value: "minute", label: "Por minuto" },
            ]}
          />

          {hourlyUnit === "hour" && (
            <View style={styles.row}>
              <Text style={styles.rowKey}>Tarifa por hora configurada</Text>
              <Text style={styles.rowValue}>{CURRENCY_FORMATTER.format(configuredHourlyRate)}</Text>
            </View>
          )}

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
            <Stepper value={hourlyQty} onChange={setHourlyQty} min={0} max={99} accessibilityLabel={`quantidade de ${hourlyUnitLabelPlural}`} />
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
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 22,
    gap: 16,
    ...cardShadow,
  },
  title: {
    fontSize: 16,
    fontFamily: titleFont("bold"),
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
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
    flexShrink: 1,
    paddingRight: 8,
  },
  rowValue: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  inputBlock: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textFaint,
  },
  input: {
    height: 40,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.inputBackground,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: bodyFont("bold"),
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
    fontFamily: monoFont("semibold"),
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: ticketColors.textFaint,
  },
  totalValue: {
    fontSize: 20,
    fontFamily: titleFont("bold"),
    color: ticketColors.accentAlt,
  },
  breakdownHint: {
    fontSize: 11.5,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    marginTop: -6,
  },
});
