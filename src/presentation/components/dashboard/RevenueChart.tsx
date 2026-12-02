import { StyleSheet, Text, View } from "react-native";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";
import { Bar3D } from "@/presentation/components/ui/Bar3D";
import { MonthlyRevenuePoint } from "@/shared/utils/monthlyRevenue";

interface RevenueChartProps {
  data: MonthlyRevenuePoint[];
}

const CHART_HEIGHT = 180;

export function RevenueChart({ data }: RevenueChartProps) {
  const maxRevenue = Math.max(1, ...data.map((point) => point.revenue));

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Faturamento</Text>
          <Text style={styles.subtitle}>Últimos {data.length} meses</Text>
        </View>
      </View>

      <View style={styles.chart}>
        {data.map((point) => {
          const heightPct = point.revenue > 0 ? Math.max(4, (point.revenue / maxRevenue) * 100) : 0;
          return (
            <View key={point.label} style={styles.barWrap}>
              <View style={styles.barTrack}>
                <Bar3D heightPercent={heightPct} state={point.isCurrentMonth ? "on" : "dim"} style={styles.bar} />
              </View>
              <Text style={styles.barLabel}>{point.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: ticketColors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 22,
    ...cardShadow,
  },
  headerRow: {
    marginBottom: 18,
  },
  title: {
    fontSize: 16,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textFaint,
    marginTop: 2,
  },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 18,
    height: CHART_HEIGHT,
  },
  barWrap: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    gap: 12,
  },
  barTrack: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  bar: {
    width: "46%",
    maxWidth: 36,
  },
  barLabel: {
    fontSize: 12,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textFaint,
  },
});
