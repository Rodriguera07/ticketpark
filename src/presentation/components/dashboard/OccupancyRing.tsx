import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Stop } from "react-native-svg";
import { router } from "expo-router";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";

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
      {/* Inclinação 3D via transform (RN aceita perspective/rotateX no array
          `transform`) — imita o anel visto de ângulo da referência (que usa
          conic-gradient + mask); o texto central fica fora do tilt, plano. */}
      <View style={styles.ringOuter}>
        <View style={styles.ringTilted}>
          <Svg width={SIZE} height={SIZE}>
            <Defs>
              <LinearGradient id="ringGradient" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#5EEAD4" />
                <Stop offset="1" stopColor="#0B4F6C" />
              </LinearGradient>
            </Defs>
            <G rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}>
              <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={ticketColors.grayBg} strokeWidth={STROKE} />
              <Circle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke="url(#ringGradient)"
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={dashoffset}
              />
            </G>
          </Svg>
        </View>
        <View style={styles.ringCenter}>
          <Text style={styles.ringValue}>{Math.round(ratio * 100)}%</Text>
          <Text style={styles.ringCaption}>OCUPADO</Text>
        </View>
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <Text style={[styles.legendValue, styles.legendValueAccent]}>{occupied}</Text>
          <Text style={styles.legendLabel}>Ocupadas</Text>
        </View>
        <View style={styles.legendItem}>
          <Text style={[styles.legendValue, styles.legendValueGreen]}>{free}</Text>
          <Text style={styles.legendLabel}>Livres</Text>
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
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 22,
    ...cardShadow,
  },
  title: {
    fontSize: 16,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
    marginBottom: 6,
  },
  ringOuter: {
    width: SIZE,
    height: SIZE,
    alignSelf: "center",
    marginVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  ringTilted: {
    position: "absolute",
    width: SIZE,
    height: SIZE,
    transform: [{ perspective: 700 }, { rotateX: "52deg" }],
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 6,
  },
  ringCenter: {
    alignItems: "center",
    justifyContent: "center",
  },
  ringValue: {
    fontSize: 32,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
    letterSpacing: -1,
    lineHeight: 34,
  },
  ringCaption: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1,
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
    fontSize: 20,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
  },
  legendValueAccent: {
    color: ticketColors.accentAlt,
  },
  legendValueGreen: {
    color: ticketColors.greenStrong,
  },
  legendLabel: {
    fontSize: 11.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textFaint,
  },
  emptyState: {
    gap: 8,
    paddingVertical: 12,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  emptyLink: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accent,
  },
});
