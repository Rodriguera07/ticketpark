import { ReactNode } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FONT_WEIGHTS } from "@/presentation/theme/fonts";
import { HERO_GRADIENT } from "@/presentation/components/dashboard/DashboardHero";

export interface ScreenHeaderChip {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  label: string;
}

interface ScreenHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  chips?: ScreenHeaderChip[];
  /** Ação à direita (botão translúcido/branco). */
  action?: ReactNode;
  /** true na web larga (sidebar): vira um cartão arredondado dentro do conteúdo. */
  wide?: boolean;
  /**
   * Padding do conteúdo da tela — no celular o cabeçalho sangra até as bordas
   * (margem negativa desse tamanho) e ocupa a área da barra de status.
   */
  bleed?: number;
}

/** Cabeçalho em degradê compartilhado pelas telas do painel (mesmo visual do login e do Painel). */
export function ScreenHeader({ eyebrow, title, subtitle, chips, action, wide = false, bleed = 16 }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = !wide && (height < 700 || width < 340);

  return (
    <LinearGradient
      colors={HERO_GRADIENT}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.base,
        wide
          ? styles.wide
          : [styles.mobile, { marginHorizontal: -bleed, marginTop: -bleed, paddingTop: insets.top + (compact ? 12 : 20) }],
        compact && styles.compact,
      ]}
    >
      <View style={styles.row}>
        <View style={styles.textGroup}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
          {subtitle && !compact ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>

      {chips && chips.length > 0 && (
        <View style={styles.chipRow}>
          {chips.map((chip) => (
            <View key={chip.label} style={styles.chip}>
              <Ionicons name={chip.icon} size={15} color="rgba(255,255,255,0.85)" />
              <Text style={styles.chipValue}>{chip.value}</Text>
              <Text style={styles.chipLabel}>{chip.label}</Text>
            </View>
          ))}
        </View>
      )}
    </LinearGradient>
  );
}

/** Botão redondo translúcido para usar em `action`. */
export function HeaderIconButton({ children }: { children: ReactNode }) {
  return <View style={styles.iconButton}>{children}</View>;
}

const styles = StyleSheet.create({
  base: { gap: 14 },
  mobile: {
    paddingHorizontal: 22,
    paddingBottom: 26,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  wide: { borderRadius: 28, padding: 28 },
  compact: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  textGroup: { flex: 1, gap: 4 },
  eyebrow: { fontSize: 11, letterSpacing: 2, color: "rgba(255,255,255,0.7)", fontFamily: FONT_WEIGHTS.bold },
  title: { fontSize: 28, color: "#FFFFFF", letterSpacing: -0.5, fontFamily: FONT_WEIGHTS.extrabold },
  titleCompact: { fontSize: 22 },
  subtitle: { fontSize: 14, lineHeight: 20, color: "rgba(255,255,255,0.8)", fontFamily: FONT_WEIGHTS.medium },
  action: { flexShrink: 0 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  chipValue: { fontSize: 14, color: "#FFFFFF", fontFamily: FONT_WEIGHTS.extrabold },
  chipLabel: { fontSize: 12, color: "rgba(255,255,255,0.78)", fontFamily: FONT_WEIGHTS.semibold },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
});
