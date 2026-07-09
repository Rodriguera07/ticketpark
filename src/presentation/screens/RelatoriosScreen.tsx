import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { SafeAreaView } from "react-native-safe-area-context";
import { PeriodReport } from "@/domain/entities/Report";
import { FORM_MAX_WIDTH, ticketColors } from "@/presentation/theme/ticketPalette";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { WebDateField } from "@/presentation/components/ticket/WebDateField";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { endOfDay, formatDateShort, startOfDay } from "@/shared/utils/formatters";
import { showAlert } from "@/shared/utils/alert";

type QuickFilterKey = "daily" | "weekly" | "monthly";
type ActivePicker = "start" | "end" | null;

const QUICK_FILTERS: { key: QuickFilterKey; label: string; daysBack: number }[] = [
  { key: "daily", label: "Diário", daysBack: 0 },
  { key: "weekly", label: "Semanal", daysBack: 6 },
  { key: "monthly", label: "Mensal", daysBack: 29 },
];

export function RelatoriosScreen() {
  const { getPeriodReport, printPeriodReport } = useTickets();

  const [startDate, setStartDate] = useState(() => startOfDay(new Date()));
  const [endDate, setEndDate] = useState(() => endOfDay(new Date()));
  const [quickFilter, setQuickFilter] = useState<QuickFilterKey | null>("daily");
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [report, setReport] = useState<PeriodReport | null>(null);
  const [loadingAction, setLoadingAction] = useState<"screen" | "print" | null>(null);

  const periodLabel = useMemo(() => {
    const match = QUICK_FILTERS.find((item) => item.key === quickFilter);
    if (match) return match.label;
    return `${formatDateShort(startDate)} a ${formatDateShort(endDate)}`;
  }, [quickFilter, startDate, endDate]);

  const applyQuickFilter = (filter: QuickFilterKey, daysBack: number) => {
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - daysBack);

    setStartDate(startOfDay(start));
    setEndDate(endOfDay(now));
    setQuickFilter(filter);
    setReport(null);
  };

  const handlePickDate = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setActivePicker(null);
    if (event.type !== "set" || !selected) return;

    if (activePicker === "start") {
      const nextStart = startOfDay(selected);
      setStartDate(nextStart);
      if (nextStart > endDate) setEndDate(endOfDay(selected));
    } else if (activePicker === "end") {
      setEndDate(endOfDay(selected));
    }

    setQuickFilter(null);
    setReport(null);
  };

  const handleShowOnScreen = async () => {
    setLoadingAction("screen");
    try {
      const result = await getPeriodReport(startDate, endDate);
      setReport(result);
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePrint = async () => {
    setLoadingAction("print");
    try {
      const result = await getPeriodReport(startDate, endDate);
      setReport(result);
      const printResult = await printPeriodReport(result, periodLabel);
      showAlert("Relatório", printResult.message);
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Relatórios</Text>
        <Text style={styles.subtitle}>Selecione o período para consultar ou imprimir</Text>

        <View style={styles.quickFilterRow}>
          {QUICK_FILTERS.map((filter) => {
            const isActive = quickFilter === filter.key;
            return (
              <Pressable
                key={filter.key}
                onPress={() => applyQuickFilter(filter.key, filter.daysBack)}
                style={[styles.quickFilterPill, isActive && styles.quickFilterPillActive]}
              >
                <Text style={[styles.quickFilterLabel, isActive && styles.quickFilterLabelActive]}>
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TicketFormCard>
          <Text style={styles.sectionLabel}>Período customizado</Text>

          {Platform.OS === "web" ? (
            <View style={styles.dateRow}>
              <View style={styles.dateField}>
                <Ionicons name="calendar-outline" size={18} color={ticketColors.textMuted} />
                <WebDateField
                  label="Início"
                  value={startDate}
                  maxDate={endDate}
                  onChange={(selected) => {
                    const nextStart = startOfDay(selected);
                    setStartDate(nextStart);
                    if (nextStart > endDate) setEndDate(endOfDay(selected));
                    setQuickFilter(null);
                    setReport(null);
                  }}
                />
              </View>

              <View style={styles.dateField}>
                <Ionicons name="calendar-outline" size={18} color={ticketColors.textMuted} />
                <WebDateField
                  label="Fim"
                  value={endDate}
                  minDate={startDate}
                  onChange={(selected) => {
                    setEndDate(endOfDay(selected));
                    setQuickFilter(null);
                    setReport(null);
                  }}
                />
              </View>
            </View>
          ) : (
            <>
              <View style={styles.dateRow}>
                <Pressable
                  style={styles.dateField}
                  onPress={() => setActivePicker(activePicker === "start" ? null : "start")}
                >
                  <Ionicons name="calendar-outline" size={18} color={ticketColors.textMuted} />
                  <View>
                    <Text style={styles.dateLabel}>Início</Text>
                    <Text style={styles.dateValue}>{formatDateShort(startDate)}</Text>
                  </View>
                </Pressable>

                <Pressable
                  style={styles.dateField}
                  onPress={() => setActivePicker(activePicker === "end" ? null : "end")}
                >
                  <Ionicons name="calendar-outline" size={18} color={ticketColors.textMuted} />
                  <View>
                    <Text style={styles.dateLabel}>Fim</Text>
                    <Text style={styles.dateValue}>{formatDateShort(endDate)}</Text>
                  </View>
                </Pressable>
              </View>

              {activePicker && (
                <DateTimePicker
                  value={activePicker === "start" ? startDate : endDate}
                  mode="date"
                  display={Platform.OS === "ios" ? "inline" : "default"}
                  onChange={handlePickDate}
                  maximumDate={activePicker === "start" ? endDate : undefined}
                  minimumDate={activePicker === "end" ? startDate : undefined}
                />
              )}

              {Platform.OS === "ios" && activePicker && (
                <TicketButton label="Concluir" variant="secondary" onPress={() => setActivePicker(null)} />
              )}
            </>
          )}
        </TicketFormCard>

        <View style={styles.actionsRow}>
          <TicketButton
            label="Exibir na Tela"
            icon="eye-outline"
            variant="secondary"
            onPress={handleShowOnScreen}
            loading={loadingAction === "screen"}
            style={styles.actionButton}
          />
          <TicketButton
            label="Imprimir Relatório"
            icon="print-outline"
            onPress={handlePrint}
            loading={loadingAction === "print"}
            style={styles.actionButton}
          />
        </View>

        {report && (
          <TicketFormCard>
            <Text style={styles.sectionLabel}>{periodLabel}</Text>

            <View style={styles.resultRow}>
              <View style={styles.resultItem}>
                <MaterialCommunityIcons name="car" size={22} color={ticketColors.textPrimary} />
                <Text style={styles.resultValue}>{report.carCount}</Text>
                <Text style={styles.resultCaption}>Carros</Text>
              </View>
              <View style={styles.resultItem}>
                <MaterialCommunityIcons name="motorbike" size={22} color={ticketColors.textPrimary} />
                <Text style={styles.resultValue}>{report.motorcycleCount}</Text>
                <Text style={styles.resultCaption}>Motos</Text>
              </View>
              <View style={styles.resultItem}>
                <Ionicons name="layers-outline" size={22} color={ticketColors.textPrimary} />
                <Text style={styles.resultValue}>{report.vehiclesCount}</Text>
                <Text style={styles.resultCaption}>Total</Text>
              </View>
            </View>

            <View style={styles.revenueRow}>
              <Ionicons name="cash-outline" size={24} color={ticketColors.textPrimary} />
              <View>
                <Text style={styles.resultCaption}>Faturamento do período</Text>
                <Text style={styles.revenueValue}>{CURRENCY_FORMATTER.format(report.totalRevenue)}</Text>
              </View>
            </View>
          </TicketFormCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  content: {
    padding: 16,
    gap: 16,
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#F5F5F0",
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.6)",
    marginTop: -8,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  quickFilterRow: {
    flexDirection: "row",
    gap: 8,
  },
  quickFilterPill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: ticketColors.card,
  },
  quickFilterPillActive: {
    backgroundColor: ticketColors.accent,
  },
  quickFilterLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.textMuted,
  },
  quickFilterLabelActive: {
    color: ticketColors.accentText,
  },
  dateRow: {
    flexDirection: "row",
    gap: 12,
  },
  dateField: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  dateLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: ticketColors.textMuted,
  },
  dateValue: {
    fontSize: 15,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  resultRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  resultItem: {
    alignItems: "center",
    gap: 4,
  },
  resultValue: {
    fontSize: 20,
    fontWeight: "800",
    color: ticketColors.textPrimary,
  },
  resultCaption: {
    fontSize: 12,
    fontWeight: "600",
    color: ticketColors.textMuted,
  },
  revenueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: ticketColors.inputBorder,
  },
  revenueValue: {
    fontSize: 22,
    fontWeight: "800",
    color: ticketColors.textPrimary,
  },
});
