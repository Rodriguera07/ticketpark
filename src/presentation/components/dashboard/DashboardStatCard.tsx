import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";

export type StatCardTone = "blue" | "violet" | "green" | "amber";

const TONE_COLORS: Record<StatCardTone, { bg: string; fg: string }> = {
  blue: { bg: ticketColors.accentMuted, fg: ticketColors.accent },
  violet: { bg: ticketColors.violetBg, fg: ticketColors.violet },
  green: { bg: ticketColors.greenBg, fg: ticketColors.green },
  amber: { bg: ticketColors.amberBg, fg: ticketColors.amber },
};

interface DashboardStatCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  caption: string;
  tone?: StatCardTone;
  style?: ViewStyle;
}

export function DashboardStatCard({ icon, label, value, caption, tone = "blue", style }: DashboardStatCardProps) {
  const toneColors = TONE_COLORS[tone];

  return (
    <View style={[styles.card, style]}>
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
    </View>
  );
}

const styles = StyleSheet.create({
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
});
