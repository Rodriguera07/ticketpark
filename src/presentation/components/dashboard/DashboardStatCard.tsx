import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";

interface DashboardStatCardProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  caption: string;
  highlighted?: boolean;
  style?: ViewStyle;
}

export function DashboardStatCard({ icon, label, value, caption, highlighted = false, style }: DashboardStatCardProps) {
  return (
    <View style={[styles.card, highlighted ? styles.cardHighlighted : styles.cardDefault, style]}>
      <View style={styles.labelRow}>
        <Ionicons name={icon} size={16} color={highlighted ? ticketColors.accentText : ticketColors.textMuted} />
        <Text style={[styles.label, highlighted && styles.labelOnAccent]}>{label}</Text>
      </View>
      {/* Espaço não-quebrável — sem ele "R$ 150,00" pode quebrar no meio do
      valor em cards estreitos (2 por linha na web estreita/mobile). */}
      <Text style={[styles.value, highlighted && styles.valueOnAccent]} numberOfLines={1}>
        {value.replace(/ /g, " ")}
      </Text>
      <Text style={[styles.caption, highlighted && styles.captionOnAccent]}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 220,
    borderRadius: 20,
    padding: 20,
    gap: 8,
  },
  cardDefault: {
    backgroundColor: ticketColors.card,
  },
  cardHighlighted: {
    backgroundColor: ticketColors.accent,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: ticketColors.textMuted,
    textTransform: "uppercase",
  },
  labelOnAccent: {
    color: ticketColors.accentText,
    opacity: 0.75,
  },
  value: {
    fontSize: 22,
    fontWeight: "800",
    color: ticketColors.textPrimary,
  },
  valueOnAccent: {
    color: ticketColors.accentText,
  },
  caption: {
    fontSize: 13,
    fontWeight: "500",
    color: ticketColors.textMuted,
  },
  captionOnAccent: {
    color: ticketColors.accentText,
    opacity: 0.75,
  },
});
