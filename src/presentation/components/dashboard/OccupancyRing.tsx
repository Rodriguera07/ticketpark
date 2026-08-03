import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { router } from "expo-router";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";

interface OccupancyRingProps {
  occupied: number;
  totalSpots: number;
}

const SIZE = 150;
const STROKE = 14;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function OccupancyRing({ occupied, totalSpots }: OccupancyRingProps) {
  if (totalSpots <= 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Ocupação do pátio</Text>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Configure o total de vagas em Ajustes para ver a ocupação.</Text>
          <Pressable onPress={() => router.push("/(tabs)/ajustes")}>
            <Text style={styles.emptyLink}>Ir para Ajustes</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const free = Math.max(0, totalSpots - occupied);
  const ratio = Math.min(1, occupied / totalSpots);
  const dashoffset = CIRCUMFERENCE * (1 - ratio);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Ocupação do pátio</Text>
      <View style={styles.ring}>
        <Svg width={SIZE} height={SIZE}>
          <G rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={ticketColors.grayBg} strokeWidth={STROKE} />
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={ticketColors.accent}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashoffset}
            />
          </G>
        </Svg>
        <View style={styles.ringCenter}>
          <Text style={styles.ringValue}>{Math.round(ratio * 100)}%</Text>
          <Text style={styles.ringCaption}>ocupado</Text>
        </View>
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <Text style={styles.legendValue}>{occupied}</Text>
          <View style={styles.legendLabelRow}>
            <View style={[styles.dot, { backgroundColor: ticketColors.accent }]} />
            <Text style={styles.legendLabel}>Ocupadas</Text>
          </View>
        </View>
        <View style={styles.legendItem}>
          <Text style={styles.legendValue}>{free}</Text>
          <View style={styles.legendLabelRow}>
            <View style={[styles.dot, styles.dotFree]} />
            <Text style={styles.legendLabel}>Livres</Text>
          </View>
        </View>
        <View style={styles.legendItem}>
          <Text style={styles.legendValue}>{totalSpots}</Text>
          <Text style={styles.legendLabel}>Total</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ticketColors.card,
    borderRadius: radius.lg,
    padding: 22,
    ...cardShadow,
  },
  title: {
    fontSize: 16,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
    marginBottom: 6,
  },
  ring: {
    width: SIZE,
    height: SIZE,
    alignSelf: "center",
    marginVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  ringCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  ringValue: {
    fontSize: 30,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
    letterSpacing: -1,
    lineHeight: 32,
  },
  ringCaption: {
    fontSize: 12,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textFaint,
    marginTop: 2,
  },
  legend: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 6,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: ticketColors.line,
  },
  legendItem: {
    alignItems: "center",
    gap: 4,
  },
  legendValue: {
    fontSize: 18,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
  },
  legendLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotFree: {
    backgroundColor: ticketColors.grayBg,
    borderWidth: 1,
    borderColor: ticketColors.line,
  },
  legendLabel: {
    fontSize: 11.5,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textFaint,
  },
  emptyState: {
    gap: 8,
    paddingVertical: 12,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
  },
  emptyLink: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: ticketColors.accent,
  },
});
