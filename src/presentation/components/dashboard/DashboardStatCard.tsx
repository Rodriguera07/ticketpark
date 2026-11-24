import { useState } from "react";
import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Polyline } from "react-native-svg";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";

export type StatCardTone = "blue" | "violet" | "green" | "amber";

const TONE_COLORS: Record<StatCardTone, { bg: string; fg: string }> = {
  blue: { bg: ticketColors.accentMuted, fg: ticketColors.accent },
  violet: { bg: ticketColors.violetBg, fg: ticketColors.violet },
  green: { bg: ticketColors.greenBg, fg: ticketColors.green },
  amber: { bg: ticketColors.amberBg, fg: ticketColors.amber },
};

export interface StatCardTrend {
  direction: "up" | "down";
  label: string;
}

interface DashboardStatCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  caption: string;
  tone?: StatCardTone;
  style?: ViewStyle;
  // Chipzinho de tendência no canto superior direito (ex: "+18%") — omitido
  // quando não há uma comparação com o período anterior que faça sentido.
  trend?: StatCardTrend;
  // Série curta pra desenhar a linha fina abaixo do valor — precisa de pelo
  // menos 2 pontos, senão não há o que traçar.
  sparkline?: number[];
}

// Transição suave de hover — só existe na web (RN nativo ignora a prop).
const webTransition = { transitionProperty: "transform, box-shadow", transitionDuration: "180ms" } as unknown as ViewStyle;

const SPARK_WIDTH = 72;
const SPARK_HEIGHT = 22;

function buildSparklinePoints(values: number[]): string {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;

  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * SPARK_WIDTH;
      // Sem variação na série: traça uma linha reta no meio em vez de
      // dividir por zero.
      const y = range === 0 ? SPARK_HEIGHT / 2 : SPARK_HEIGHT - ((value - min) / range) * SPARK_HEIGHT;
      return `${x},${y}`;
    })
    .join(" ");
}

export function DashboardStatCard({ icon, label, value, caption, tone = "blue", style, trend, sparkline }: DashboardStatCardProps) {
  const toneColors = TONE_COLORS[tone];
  const showSparkline = sparkline != null && sparkline.length > 1;
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[styles.card, style, hovered && styles.cardHovered, webTransition]}
    >
      {trend && (
        <View style={[styles.trendChip, trend.direction === "up" ? styles.trendChipUp : styles.trendChipDown]}>
          <Ionicons
            name={trend.direction === "up" ? "arrow-up" : "arrow-down"}
            size={11}
            color={trend.direction === "up" ? ticketColors.green : ticketColors.danger}
          />
          <Text style={[styles.trendChipText, { color: trend.direction === "up" ? ticketColors.green : ticketColors.danger }]}>
            {trend.label}
          </Text>
        </View>
      )}

      <View style={[styles.iconBox, { backgroundColor: toneColors.bg }]}>
        <Ionicons name={icon} size={20} color={toneColors.fg} />
      </View>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.caption} numberOfLines={1}>
        {caption}
      </Text>

      {showSparkline && (
        <View style={styles.sparklineWrap}>
          <Svg width={SPARK_WIDTH} height={SPARK_HEIGHT}>
            <Polyline
              points={buildSparklinePoints(sparkline)}
              fill="none"
              stroke={toneColors.fg}
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardHovered: {
    transform: [{ translateY: -4 }],
    shadowOpacity: 0.16,
    shadowRadius: 28,
  },
  card: {
    flexGrow: 1,
    flexBasis: 220,
    backgroundColor: ticketColors.card,
    borderRadius: radius.lg,
    padding: 20,
    gap: 6,
    ...cardShadow,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textMuted,
  },
  value: {
    fontSize: 25,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
    letterSpacing: -0.5,
  },
  caption: {
    fontSize: 12.5,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textFaint,
    marginTop: 2,
  },
  trendChip: {
    position: "absolute",
    top: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  trendChipUp: {
    backgroundColor: ticketColors.greenBg,
  },
  trendChipDown: {
    backgroundColor: ticketColors.dangerBg,
  },
  trendChipText: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
  },
  sparklineWrap: {
    marginTop: 4,
  },
});
