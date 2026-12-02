import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont } from "@/presentation/theme/fonts";

interface PillProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
  tone?: "neutral" | "success" | "danger";
}

// Chip de filtro/status — ativo vira gradiente dourado (igual ao botão
// primário, só menor); sem onPress funciona como selo estático (ex: status
// "Confirmada" de uma reserva, tone="success").
export function Pill({ label, active, onPress, icon, tone = "neutral" }: PillProps) {
  const content = (
    <View style={styles.inner}>
      {icon}
      <Text style={[styles.label, active && styles.labelActive, tone === "success" && styles.labelSuccess, tone === "danger" && styles.labelDanger]}>
        {label}
      </Text>
    </View>
  );

  if (active) {
    return (
      <LinearGradient
        colors={[ticketColors.accentGradientStart, ticketColors.accentGradientMid, ticketColors.accentGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.pillActive}
      >
        {onPress ? (
          <Pressable onPress={onPress} style={styles.pressableFill} hitSlop={6}>
            {content}
          </Pressable>
        ) : (
          content
        )}
      </LinearGradient>
    );
  }

  const toneStyle = tone === "success" ? styles.pillSuccess : tone === "danger" ? styles.pillDanger : styles.pill;

  if (!onPress) {
    return <View style={toneStyle}>{content}</View>;
  }

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [toneStyle, pressed && styles.pillPressed]} hitSlop={6}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 36,
    borderRadius: 10,
    paddingHorizontal: 14,
    backgroundColor: ticketColors.tabTrack,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    justifyContent: "center",
  },
  pillActive: {
    height: 36,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  pillSuccess: {
    height: 30,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: ticketColors.greenBg,
    borderWidth: 1,
    borderColor: "#34D3995A",
    justifyContent: "center",
  },
  pillDanger: {
    height: 30,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: ticketColors.dangerBg,
    justifyContent: "center",
  },
  pillPressed: {
    opacity: 0.8,
  },
  pressableFill: {
    flex: 1,
    justifyContent: "center",
  },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  labelActive: {
    color: ticketColors.accentText,
  },
  labelSuccess: {
    color: ticketColors.greenStrong,
  },
  labelDanger: {
    color: ticketColors.danger,
  },
});
