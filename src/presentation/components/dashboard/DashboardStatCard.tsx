import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Polyline } from "react-native-svg";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";

export type StatCardTone = "blue" | "violet" | "green" | "amber";

// Nomes de tom mantidos iguais (todo call-site já usa "blue"/"violet"/
// "green"/"amber") — só os valores de gradiente/ícone mudaram pro redesign
// claro (família fria teal/esmeralda/índigo/azul-céu, sem dourado/laranja).
const TONE_GRADIENTS: Record<StatCardTone, { colors: readonly [string, string]; fg: string }> = {
  blue: { colors: ["#5EEAD4", "#0E7490"], fg: "#042F2E" },
  green: { colors: ["#6EE7B7", "#059669"], fg: "#022C22" },
  violet: { colors: ["#C7D2FE", "#6366F1"], fg: "#1E1B4B" },
  amber: { colors: ["#BAE6FD", "#0284C7"], fg: "#0C4A6E" },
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

/** KPI do Painel/Histórico — "ico" 3D da referência (gradiente + inset highlight). */
export function DashboardStatCard({ icon, label, value, caption, tone = "blue", style, trend, sparkline }: DashboardStatCardProps) {
  const toneGradient = TONE_GRADIENTS[tone];
  const showSparkline = sparkline != null && sparkline.length > 1;

  return (
    <View style={[styles.card, style]}>
      {trend && (
        <View style={[styles.trendChip, trend.direction === "up" ? styles.trendChipUp : styles.trendChipDown]}>
          <Ionicons
            name={trend.direction === "up" ? "arrow-up" : "arrow-down"}
            size={11}
            color={trend.direction === "up" ? ticketColors.greenStrong : ticketColors.danger}
          />
          <Text style={[styles.trendChipText, { color: trend.direction === "up" ? ticketColors.greenStrong : ticketColors.danger }]}>
            {trend.label}
          </Text>
        </View>
      )}

      <LinearGradient colors={toneGradient.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.iconBox}>
        <View style={styles.iconBoxHighlight} />
        <Ionicons name={icon} size={20} color={toneGradient.fg} />
      </LinearGradient>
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
              stroke={toneGradient.fg}
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 220,
    backgroundColor: ticketColors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 20,
    gap: 6,
    ...cardShadow,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
    overflow: "hidden",
  },
  // Aproxima o `inset 0 1px 0 rgba(255,255,255,.45)` da referência (RN não
  // tem sombra interna) — uma tira clara fina colada no topo do ícone.
  iconBoxHighlight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "45%",
    backgroundColor: "#FFFFFF2E",
  },
  label: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  value: {
    fontSize: 25,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
    letterSpacing: -0.5,
  },
  caption: {
    fontSize: 12.5,
    fontFamily: bodyFont("medium"),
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
    fontFamily: monoFont("semibold"),
  },
  sparklineWrap: {
    marginTop: 4,
  },
});
