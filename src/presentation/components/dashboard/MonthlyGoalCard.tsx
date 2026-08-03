import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";

interface MonthlyGoalCardProps {
  achieved: number;
  goal: number;
}

export function MonthlyGoalCard({ achieved, goal }: MonthlyGoalCardProps) {
  if (goal <= 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Meta do mês</Text>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Defina uma meta de faturamento mensal em Ajustes.</Text>
          <Pressable onPress={() => router.push("/(tabs)/ajustes")}>
            <Text style={styles.emptyLink}>Ir para Ajustes</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const ratio = Math.min(1, Math.max(0, achieved / goal));
  const remaining = Math.max(0, goal - achieved);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Meta do mês</Text>
      <View style={styles.pctLine}>
        <Text style={styles.pctLabel}>Progresso</Text>
        <Text style={styles.pctValue}>{Math.round(ratio * 100)}%</Text>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${ratio * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <Text style={styles.rowKey}>Meta</Text>
        <Text style={styles.rowValue}>{CURRENCY_FORMATTER.format(goal)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.rowKey}>Alcançado</Text>
        <Text style={styles.rowValue}>{CURRENCY_FORMATTER.format(achieved)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.rowKey}>Faltam</Text>
        <Text style={styles.rowValue}>{CURRENCY_FORMATTER.format(remaining)}</Text>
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
    marginBottom: 16,
  },
  pctLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  pctLabel: {
    fontSize: 12.5,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textFaint,
  },
  pctValue: {
    fontSize: 12.5,
    fontFamily: fontFamily("bold"),
    color: ticketColors.accent,
  },
  barTrack: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor: ticketColors.grayBg,
    overflow: "hidden",
    marginBottom: 10,
  },
  barFill: {
    height: "100%",
    borderRadius: radius.full,
    backgroundColor: ticketColors.accent,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 8,
  },
  rowKey: {
    fontSize: 13,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textFaint,
  },
  rowValue: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  emptyState: {
    gap: 8,
    paddingVertical: 4,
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
