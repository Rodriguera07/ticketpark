import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { SafeAreaView } from "react-native-safe-area-context";
import { PeriodReport } from "@/domain/entities/Report";
import { PeriodReportPrintOptions, PrinterPaperWidth } from "@/data/services/PrintService";
import { FORM_MAX_WIDTH, WIDE_CONTENT_MAX_WIDTH, ticketColors } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketSegmentedControl } from "@/presentation/components/ticket/TicketSegmentedControl";
import { TicketSwitchRow } from "@/presentation/components/ticket/TicketSwitchRow";
import { WebDateField } from "@/presentation/components/ticket/WebDateField";
import { ReportReceiptPreview } from "@/presentation/components/relatorios/ReportReceiptPreview";
import { ReportActionBar } from "@/presentation/components/relatorios/ReportActionBar";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useResponsiveLayout } from "@/presentation/contexts/ResponsiveLayoutContext";
import { endOfDay, formatDateShort, startOfDay } from "@/shared/utils/formatters";
import { showAlert } from "@/shared/utils/alert";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";

type QuickFilterKey = "daily" | "weekly" | "monthly";
type ActivePicker = "start" | "end" | null;

const QUICK_FILTERS: { key: QuickFilterKey; label: string; daysBack: number }[] = [
  { key: "daily", label: "Diário", daysBack: 0 },
  { key: "weekly", label: "Semanal", daysBack: 6 },
  { key: "monthly", label: "Mensal", daysBack: 29 },
];

const PAPER_WIDTH_OPTIONS: { value: PrinterPaperWidth; label: string }[] = [
  { value: "58mm", label: "58mm" },
  { value: "80mm", label: "80mm" },
];

// Auto-refetch do relatório ao mudar o período — evita um novo fetch a cada
// clique intermediário quando o usuário mexe em início/fim em sequência
// (ex: "início > fim" força um ajuste automático do fim também).
const REFETCH_DEBOUNCE_MS = 300;

export function RelatoriosScreen() {
  const { getPeriodReport, printPeriodReport, exportPeriodReportPdf } = useTickets();
  const { config } = useParkingConfig();
  const { isWideWeb } = useResponsiveLayout();

  const [startDate, setStartDate] = useState(() => startOfDay(new Date()));
  const [endDate, setEndDate] = useState(() => endOfDay(new Date()));
  const [quickFilter, setQuickFilter] = useState<QuickFilterKey | null>("daily");
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);

  const [paperWidth, setPaperWidth] = useState<PrinterPaperWidth>("80mm");
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeByVehicleType, setIncludeByVehicleType] = useState(true);
  const [includeByPaymentMethod, setIncludeByPaymentMethod] = useState(true);
  const [includeDailyRevenue, setIncludeDailyRevenue] = useState(true);
  const [includeExitsDetail, setIncludeExitsDetail] = useState(false);

  const [report, setReport] = useState<PeriodReport | null>(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [printLoading, setPrintLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  const periodLabel = useMemo(() => {
    const match = QUICK_FILTERS.find((item) => item.key === quickFilter);
    if (match) return match.label;
    return `${formatDateShort(startDate)} a ${formatDateShort(endDate)}`;
  }, [quickFilter, startDate, endDate]);

  const printOptions = useMemo<PeriodReportPrintOptions>(
    () => ({ includeSummary, includeByVehicleType, includeByPaymentMethod, includeDailyRevenue, includeExitsDetail }),
    [includeSummary, includeByVehicleType, includeByPaymentMethod, includeDailyRevenue, includeExitsDetail]
  );

  // Prévia sempre viva: qualquer mudança no período busca o relatório de
  // novo, sem precisar de um botão "Exibir na tela" separado.
  useEffect(() => {
    let cancelled = false;
    setReportLoading(true);
    const timer = setTimeout(async () => {
      try {
        const result = await getPeriodReport(startDate, endDate);
        if (!cancelled) setReport(result);
      } catch (error) {
        // Não deixa na tela (nem imprime) os números do período anterior.
        if (!cancelled) {
          setReport(null);
          showAlert("Relatório não carregado", error instanceof Error ? error.message : "Tente novamente.");
        }
      } finally {
        if (!cancelled) setReportLoading(false);
      }
    }, REFETCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [startDate, endDate, getPeriodReport]);

  const applyQuickFilter = (filter: QuickFilterKey, daysBack: number) => {
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - daysBack);

    setStartDate(startOfDay(start));
    setEndDate(endOfDay(now));
    setQuickFilter(filter);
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
  };

  const handlePrint = async () => {
    if (!report) return;
    setPrintLoading(true);
    try {
      const result = await printPeriodReport(report, periodLabel, paperWidth, printOptions);
      showAlert("Relatório", result.message);
    } finally {
      setPrintLoading(false);
    }
  };

  const handleExportPdf = async () => {
    if (!report) return;
    setPdfLoading(true);
    try {
      const result = await exportPeriodReportPdf(report, periodLabel, paperWidth, printOptions);
      if (Platform.OS === "web") {
        showAlert(
          "Baixar PDF",
          result.success ? 'Escolha "Salvar como PDF" na janela de impressão que abriu.' : result.message
        );
      } else {
        showAlert("Relatório", result.message);
      }
    } finally {
      setPdfLoading(false);
    }
  };

  const periodoCard = (
    <TicketFormCard>
      <Text style={styles.sectionLabel}>Período</Text>
      <TicketSegmentedControl
        value={quickFilter ?? ("" as QuickFilterKey)}
        onChange={(key) => {
          const match = QUICK_FILTERS.find((item) => item.key === key);
          if (match) applyQuickFilter(match.key, match.daysBack);
        }}
        options={QUICK_FILTERS.map((filter) => ({ value: filter.key, label: filter.label }))}
      />

      <Text style={styles.dividerLabel}>ou intervalo específico</Text>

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
              }}
            />
          </View>
        </View>
      ) : (
        <>
          <View style={styles.dateRow}>
            <Pressable style={styles.dateField} onPress={() => setActivePicker(activePicker === "start" ? null : "start")}>
              <Ionicons name="calendar-outline" size={18} color={ticketColors.textMuted} />
              <View>
                <Text style={styles.dateLabel}>Início</Text>
                <Text style={styles.dateValue}>{formatDateShort(startDate)}</Text>
              </View>
            </Pressable>

            <Pressable style={styles.dateField} onPress={() => setActivePicker(activePicker === "end" ? null : "end")}>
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
  );

  const bobinaCard = (
    <TicketFormCard>
      <Text style={styles.sectionLabel}>Largura da bobina</Text>
      <TicketSegmentedControl value={paperWidth} onChange={setPaperWidth} options={PAPER_WIDTH_OPTIONS} />

      {isWideWeb && (
        <View style={styles.actionsRow}>
          <TicketButton
            label="Baixar PDF"
            icon="download-outline"
            variant="secondary"
            onPress={handleExportPdf}
            loading={pdfLoading}
            disabled={!report}
            style={styles.actionButton}
          />
          <TicketButton
            label="Imprimir na bobina"
            icon="print-outline"
            onPress={handlePrint}
            loading={printLoading}
            disabled={!report}
            style={styles.actionButton}
          />
        </View>
      )}
    </TicketFormCard>
  );

  const incluirCard = (
    <TicketFormCard>
      <Text style={styles.sectionLabel}>Incluir</Text>
      <TicketSwitchRow label="Resumo financeiro" value={includeSummary} onValueChange={setIncludeSummary} />
      <TicketSwitchRow label="Por tipo de veículo" value={includeByVehicleType} onValueChange={setIncludeByVehicleType} />
      <TicketSwitchRow
        label="Por forma de pagamento"
        value={includeByPaymentMethod}
        onValueChange={setIncludeByPaymentMethod}
      />
      <TicketSwitchRow label="Faturamento por dia" value={includeDailyRevenue} onValueChange={setIncludeDailyRevenue} />
      <TicketSwitchRow
        label="Lista de saídas (detalhado)"
        description="Uma linha por veículo: placa, entrada, saída, valor e forma de pagamento."
        value={includeExitsDetail}
        onValueChange={setIncludeExitsDetail}
        bordered={false}
      />
    </TicketFormCard>
  );

  const previewPanel = (
    <View style={styles.previewWrap}>
      <View style={styles.previewHeadRow}>
        <Text style={styles.previewEyebrow}>Pré-visualização · bobina {paperWidth}</Text>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.liveLabel}>AO VIVO</Text>
        </View>
      </View>

      <View style={styles.printerMouth}>
        <View style={[styles.printerLed, printLoading && styles.printerLedActive]} />
        <Text style={styles.printerLabel}>GO·PRINT {paperWidth.toUpperCase()}</Text>
      </View>
      <View style={styles.printerGap} />

      {report ? (
        <ReportReceiptPreview
          report={report}
          parking={config}
          periodLabel={periodLabel}
          paperWidth={paperWidth}
          includeSummary={includeSummary}
          includeByVehicleType={includeByVehicleType}
          includeByPaymentMethod={includeByPaymentMethod}
          includeDailyRevenue={includeDailyRevenue}
          includeExitsDetail={includeExitsDetail}
        />
      ) : (
        <Text style={styles.previewLoading}>{reportLoading ? "Carregando prévia…" : "Nenhum dado para o período."}</Text>
      )}
    </View>
  );

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={isWideWeb ? styles.contentWide : styles.contentNarrow}>
        <View>
          <Text style={styles.title}>Relatórios</Text>
          <Text style={styles.subtitle}>Escolha o período e imprima na bobina, ou baixe em PDF</Text>
        </View>

        {isWideWeb ? (
          <View style={styles.wideCols}>
            <View style={styles.wideMain}>
              {periodoCard}
              {bobinaCard}
              {incluirCard}
            </View>
            <View style={styles.widePreviewCol}>{previewPanel}</View>
          </View>
        ) : (
          <>
            {periodoCard}
            {bobinaCard}
            {incluirCard}
            {previewPanel}
          </>
        )}
      </ScrollView>

      {!isWideWeb && (
        <ReportActionBar
          onPrint={handlePrint}
          onExportPdf={handleExportPdf}
          printing={printLoading}
          exporting={pdfLoading}
          disabled={!report}
        />
      )}
    </SafeAreaView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  contentNarrow: {
    padding: 16,
    paddingBottom: 120,
    gap: 16,
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  contentWide: {
    padding: 24,
    paddingBottom: 48,
    gap: 20,
    width: "100%",
    maxWidth: WIDE_CONTENT_MAX_WIDTH,
    alignSelf: "center",
  },
  title: {
    fontSize: 28,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: bodyFont("medium"),
    color: ticketColors.pageTitleMuted,
    marginTop: 4,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  dividerLabel: {
    fontSize: 11,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textFaint,
    textAlign: "center",
    marginVertical: 4,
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
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  dateValue: {
    fontSize: 15,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textPrimary,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  wideCols: {
    flexDirection: "row",
    gap: 22,
    alignItems: "flex-start",
  },
  wideMain: {
    flex: 1,
    gap: 16,
    minWidth: 0,
  },
  widePreviewCol: {
    width: 360,
    ...(Platform.OS === "web" ? ({ position: "sticky", top: 24 } as object) : null),
  },
  previewWrap: {
    gap: 10,
  },
  previewHeadRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  previewEyebrow: {
    fontSize: 10.5,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1,
    color: ticketColors.pageTitleMuted,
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
    backgroundColor: ticketColors.green,
  },
  liveLabel: {
    fontSize: 10,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1,
    color: ticketColors.greenStrong,
  },
  // "Boca" da impressora — faixa escura decorativa de onde o recibo parece
  // sair; o LED muda de verde (ocioso) pra âmbar enquanto `printLoading`.
  printerMouth: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: ticketColors.navy,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 34,
  },
  printerLed: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: ticketColors.green,
  },
  printerLedActive: {
    backgroundColor: ticketColors.amber,
  },
  printerLabel: {
    fontSize: 10,
    fontFamily: monoFont("medium"),
    letterSpacing: 1,
    color: "#C7CFDE",
  },
  printerGap: {
    height: 3,
    backgroundColor: "#05070C",
    borderRadius: 2,
  },
  previewLoading: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.pageTitleMuted,
    textAlign: "center",
    paddingVertical: 40,
  },
});
