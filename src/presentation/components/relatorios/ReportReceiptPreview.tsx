import { Platform, StyleSheet, Text, View } from "react-native";
import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { PeriodReport } from "@/domain/entities/Report";
import { PrinterPaperWidth, paymentMethodDisplay } from "@/data/services/PrintService";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { PAYMENT_METHOD_LABEL } from "@/shared/constants/paymentMethods";
import { formatDateShort, formatDateTime, formatDurationMinutes, formatPlate, vehicleTypeLabel } from "@/shared/utils/formatters";

const NOTCH_SIZE = 22;
const WIDTH_BY_PAPER: Record<PrinterPaperWidth, number> = { "58mm": 280, "80mm": 340 };
const MONO_FONT = Platform.select({ ios: "Courier", android: "monospace", default: "'JetBrains Mono', 'Courier New', Courier, monospace" });

interface ReportReceiptPreviewProps {
  report: PeriodReport;
  parking: Pick<ParkingConfig, "name" | "cnpj" | "footerMessage">;
  periodLabel: string;
  paperWidth: PrinterPaperWidth;
  includeSummary: boolean;
  includeByVehicleType: boolean;
  includeByPaymentMethod: boolean;
  includeDailyRevenue: boolean;
  includeExitsDetail: boolean;
}

export function ReportReceiptPreview({
  report,
  parking,
  periodLabel,
  paperWidth,
  includeSummary,
  includeByVehicleType,
  includeByPaymentMethod,
  includeDailyRevenue,
  includeExitsDetail,
}: ReportReceiptPreviewProps) {
  const maxDailyRevenue = report.dailyRevenue.reduce((max, day) => Math.max(max, day.revenue), 0);
  const ticketWidth = WIDTH_BY_PAPER[paperWidth];

  return (
    <View style={styles.wrapper}>
      <Perforation width={ticketWidth} />

      <View style={[styles.ticket, { width: ticketWidth }]}>
        <View style={styles.center}>
          <Text style={styles.bizName}>{parking.name.toUpperCase()}</Text>
          <Text style={styles.meta}>CNPJ {parking.cnpj}</Text>
        </View>

        <View style={styles.ruleSolid} />

        <View style={styles.center}>
          <Text style={styles.docTitle}>Relatório {periodLabel}</Text>
          <Text style={styles.meta}>
            {formatDateShort(new Date(report.startDate))} a {formatDateShort(new Date(report.endDate))}
          </Text>
          <Text style={styles.meta}>Emitido em {formatDateTime(new Date().toISOString())}</Text>
        </View>

        <View style={styles.rule} />

        <Row k="Carros" v={String(report.carCount)} />
        <Row k="Motos" v={String(report.motorcycleCount)} />
        <Row k="Total de saídas" v={String(report.vehiclesCount)} />
        <Row k="Faturado" v={CURRENCY_FORMATTER.format(report.totalRevenue)} bold />

        {includeSummary && (
          <>
            <View style={styles.rule} />
            <Text style={styles.sectionLabel}>Resumo</Text>
            <Row k="Ticket mediano" v={CURRENCY_FORMATTER.format(report.medianTicketAmount)} />
            <Text style={styles.noteIn}>média {CURRENCY_FORMATTER.format(report.averageTicketAmount)}</Text>
            <Row k="Perm. mediana" v={formatDurationMinutes(report.medianStayMinutes)} />
            <Text style={styles.noteIn}>média {formatDurationMinutes(report.averageStayMinutes)}</Text>
          </>
        )}

        {includeByVehicleType && report.byVehicleType.length > 0 && (
          <>
            <View style={styles.rule} />
            <Text style={styles.sectionLabel}>Por tipo de veículo</Text>
            {report.byVehicleType.map((entry) => (
              <Row
                key={entry.vehicleType}
                k={`${vehicleTypeLabel(entry.vehicleType)} (${entry.count})`}
                v={CURRENCY_FORMATTER.format(entry.revenue)}
              />
            ))}
          </>
        )}

        {includeByPaymentMethod && report.byPaymentMethod.length > 0 && (
          <>
            <View style={styles.rule} />
            <Text style={styles.sectionLabel}>Por forma de pagamento</Text>
            {report.byPaymentMethod.map((entry) => (
              <Row
                key={entry.paymentMethod}
                k={`${PAYMENT_METHOD_LABEL[entry.paymentMethod]} (${entry.count})`}
                v={CURRENCY_FORMATTER.format(entry.revenue)}
              />
            ))}
          </>
        )}

        {includeDailyRevenue && report.dailyRevenue.length > 0 && (
          <>
            <View style={styles.rule} />
            <Text style={styles.sectionLabel}>Faturamento por dia</Text>
            {report.dailyRevenue.map((day) => (
              <View key={day.date} style={styles.barRow}>
                <Text style={styles.barDay}>{day.weekdayLabel}</Text>
                <Text style={styles.barAmt}>{Math.round(day.revenue)}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { width: maxDailyRevenue > 0 ? `${(day.revenue / maxDailyRevenue) * 100}%` : "0%" },
                    ]}
                  />
                </View>
              </View>
            ))}
          </>
        )}

        {report.outlier && (
          <View style={styles.alertBox}>
            <Text style={styles.alertTitle}>! Atenção</Text>
            <Text style={styles.alertBody}>
              A {formatPlate(report.outlier.plate)} ficou {report.outlier.stayDays} dia
              {report.outlier.stayDays === 1 ? "" : "s"} no pátio e vale {Math.round(report.outlier.revenueShare * 100)}%
              do faturamento. Os valores medianos acima refletem melhor o período.
            </Text>
          </View>
        )}

        <View style={styles.ruleSolid} />
        <View style={styles.totalRow}>
          <Text style={styles.totalK}>Total</Text>
          <Text style={styles.totalV}>{CURRENCY_FORMATTER.format(report.totalRevenue)}</Text>
        </View>
        <View style={styles.ruleSolid} />

        {includeExitsDetail && report.exits.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Saídas do período</Text>
            {report.exits.map((exit, index) => (
              <View key={`${exit.plate}-${exit.exitTime}-${index}`} style={styles.exitRow}>
                <View style={styles.row}>
                  <Text style={styles.exitPlate}>{formatPlate(exit.plate)}</Text>
                  <Text style={styles.v}>{CURRENCY_FORMATTER.format(exit.amount)}</Text>
                </View>
                <Text style={styles.exitMeta}>
                  {formatDateTime(exit.entryTime)} → {formatDateTime(exit.exitTime)} ·{" "}
                  {paymentMethodDisplay(exit.paymentMethod, exit.chargedViaCieloTerminal)}
                </Text>
              </View>
            ))}
            <View style={styles.rule} />
          </>
        )}

        <View style={styles.center}>
          {parking.footerMessage ? <Text style={styles.footerMsg}>{parking.footerMessage}</Text> : null}
          <Text style={styles.docId}>REL-{report.startDate.slice(0, 10).replace(/-/g, "")}</Text>
          <Text style={styles.fiscalNote}>*não possui valor fiscal*</Text>
        </View>
      </View>

      <Perforation width={ticketWidth} bottom />
    </View>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.k}>{k}</Text>
      <Text style={[styles.v, bold && styles.vBold]}>{v}</Text>
    </View>
  );
}

function Perforation({ width, bottom }: { width: number; bottom?: boolean }) {
  return (
    <View style={[styles.perforationRow, { width }, bottom && styles.perforationBottom]}>
      <View style={styles.notchLeft} />
      <View style={styles.dashedLine} />
      <View style={styles.notchRight} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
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
    borderColor: "#D6D0C0",
    marginHorizontal: NOTCH_SIZE / 2 + 6,
  },
  notchLeft: {
    position: "absolute",
    left: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: ticketColors.pageBackground,
  },
  notchRight: {
    position: "absolute",
    right: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: ticketColors.pageBackground,
  },
  ticket: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 6,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  center: {
    alignItems: "center",
    gap: 2,
  },
  bizName: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    fontWeight: "800",
    color: "#000000",
    letterSpacing: 0.5,
  },
  docTitle: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "800",
    color: "#000000",
    textTransform: "uppercase",
  },
  meta: {
    fontFamily: MONO_FONT,
    fontSize: 10.5,
    color: "#4A4A4A",
  },
  rule: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: "#000000",
    marginVertical: 6,
  },
  ruleSolid: {
    borderTopWidth: 2,
    borderTopColor: "#000000",
    marginVertical: 6,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 1.5,
  },
  k: {
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    color: "#000000",
  },
  v: {
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    fontWeight: "700",
    color: "#000000",
  },
  vBold: {
    fontSize: 12.5,
  },
  sectionLabel: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    color: "#000000",
    marginBottom: 4,
  },
  noteIn: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    color: "#4A4A4A",
    marginBottom: 4,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginVertical: 2,
  },
  barDay: {
    fontFamily: MONO_FONT,
    fontSize: 10.5,
    color: "#000000",
    width: 28,
  },
  barAmt: {
    fontFamily: MONO_FONT,
    fontSize: 10.5,
    color: "#000000",
    width: 48,
    textAlign: "right",
  },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: "#EEEEEE",
  },
  barFill: {
    height: "100%",
    backgroundColor: "#000000",
  },
  alertBox: {
    borderWidth: 1,
    borderColor: "#000000",
    padding: 8,
    marginVertical: 4,
    gap: 3,
  },
  alertTitle: {
    fontFamily: MONO_FONT,
    fontSize: 10.5,
    fontWeight: "800",
    color: "#000000",
  },
  alertBody: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    lineHeight: 14,
    color: "#000000",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  totalK: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1,
    color: "#000000",
  },
  totalV: {
    fontFamily: MONO_FONT,
    fontSize: 20,
    fontWeight: "800",
    color: "#000000",
  },
  exitRow: {
    marginVertical: 3,
  },
  exitPlate: {
    fontFamily: MONO_FONT,
    fontSize: 11.5,
    fontWeight: "700",
    color: "#000000",
  },
  exitMeta: {
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    color: "#4A4A4A",
  },
  footerMsg: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    color: "#4A4A4A",
    textAlign: "center",
    marginTop: 6,
  },
  docId: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: "#8B8577",
    letterSpacing: 1.5,
    marginTop: 6,
  },
  fiscalNote: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: "#8B8577",
    marginTop: 2,
  },
});
