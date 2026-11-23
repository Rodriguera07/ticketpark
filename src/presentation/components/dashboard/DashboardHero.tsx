import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontFamily } from "@/presentation/theme/fonts";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import type { StatCardTrend } from "@/presentation/components/dashboard/DashboardStatCard";

// Mesmo degradê da tela de login — liga as duas telas visualmente.
export const HERO_GRADIENT = ["#141B34", "#27329A", "#3B4FF5"] as const;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function firstNameFromEmail(email: string | undefined): string {
  if (!email) return "";
  const local = email.split("@")[0].replace(/[._-]+/g, " ").trim().split(" ")[0] ?? "";
  return local.charAt(0).toUpperCase() + local.slice(1);
}

interface HeroAction {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  active?: boolean;
  badge?: number;
}

interface MiniStat {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}

interface MobileHeroProps {
  userName: string;
  revenue: string;
  revenueCaption: string;
  trend?: StatCardTrend;
  stats: MiniStat[];
  actions: HeroAction[];
  compact: boolean;
  notificationSlot?: ReactNode;
}

/** Topo do painel no celular / maquininha: saudação, faturamento do dia e resumo do pátio. */
export function DashboardHeroMobile({
  userName,
  revenue,
  revenueCaption,
  trend,
  stats,
  actions,
  compact,
  notificationSlot,
}: MobileHeroProps) {
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={HERO_GRADIENT}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.mobileHero, { paddingTop: insets.top + (compact ? 10 : 18) }, compact && styles.mobileHeroCompact]}
    >
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          <View style={styles.logoChip}>
            <BrandLogo size={26} />
          </View>
          <View style={styles.flexShrink}>
            <Text style={styles.greeting}>{greeting()}</Text>
            <Text style={styles.userName} numberOfLines={1}>
              {userName || "Operador"}
            </Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          {actions.map((action) => (
            <Pressable
              key={action.label}
              onPress={action.onPress}
              accessibilityLabel={action.label}
              hitSlop={4}
              style={({ pressed }) => [styles.roundButton, action.active && styles.roundButtonActive, pressed && styles.pressed]}
            >
              <Ionicons name={action.icon} size={19} color="#FFFFFF" />
            </Pressable>
          ))}
          {notificationSlot}
        </View>
      </View>

      <View style={styles.revenueBlock}>
        <Text style={styles.revenueLabel}>FATURAMENTO HOJE</Text>
        <View style={styles.revenueRow}>
          <Text style={[styles.revenueValue, compact && styles.revenueValueCompact]} numberOfLines={1} adjustsFontSizeToFit>
            {revenue}
          </Text>
          {trend && (
            <View style={styles.trendChip}>
              <Ionicons name={trend.direction === "up" ? "trending-up" : "trending-down"} size={13} color="#FFFFFF" />
              <Text style={styles.trendText}>{trend.label}</Text>
            </View>
          )}
        </View>
        <Text style={styles.revenueCaption}>{revenueCaption}</Text>
      </View>

      <View style={styles.statsRow}>
        {stats.map((stat) => (
          <View key={stat.label} style={[styles.statTile, compact && styles.statTileCompact]}>
            <Ionicons name={stat.icon} size={compact ? 14 : 16} color="rgba(255,255,255,0.8)" />
            <Text style={[styles.statValue, compact && styles.statValueCompact]} numberOfLines={1}>
              {stat.value}
            </Text>
            <Text style={styles.statLabel} numberOfLines={1}>
              {stat.label}
            </Text>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}

interface WideHeroProps {
  userName: string;
  dateLabel: string;
  occupied: number;
  totalSpots: number;
  onNewCheckIn: () => void;
  onReservations: () => void;
}

/** Faixa de boas-vindas do painel web: saudação, ocupação do pátio e atalhos. */
export function DashboardHeroWide({ userName, dateLabel, occupied, totalSpots, onNewCheckIn, onReservations }: WideHeroProps) {
  const percent = totalSpots > 0 ? Math.min(100, Math.round((occupied / totalSpots) * 100)) : 0;

  return (
    <LinearGradient colors={HERO_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.wideHero}>
      <View style={styles.wideLeft}>
        <Text style={styles.wideEyebrow}>{dateLabel.toUpperCase()}</Text>
        <Text style={styles.wideTitle}>
          {greeting()}
          {userName ? `, ${userName}` : ""}
        </Text>
        <Text style={styles.wideSubtitle}>Confira o movimento do seu estacionamento hoje.</Text>

        <View style={styles.wideButtons}>
          <Pressable onPress={onNewCheckIn} style={({ pressed }) => [styles.whiteButton, pressed && styles.pressed]}>
            <Ionicons name="add" size={18} color="#27329A" />
            <Text style={styles.whiteButtonLabel}>Novo check-in</Text>
          </Pressable>
          <Pressable onPress={onReservations} style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}>
            <Ionicons name="calendar-outline" size={16} color="#FFFFFF" />
            <Text style={styles.ghostButtonLabel}>Reservas</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.wideRight}>
        <View style={styles.occupancyHead}>
          <Text style={styles.occupancyLabel}>OCUPAÇÃO DO PÁTIO</Text>
          <Text style={styles.occupancyPercent}>{percent}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${percent}%` }]} />
        </View>
        <Text style={styles.occupancyCaption}>
          {occupied} de {totalSpots} vagas ocupadas
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  flexShrink: { flexShrink: 1 },

  // ---- Mobile ----
  mobileHero: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 18,
  },
  mobileHeroCompact: { paddingHorizontal: 14, paddingBottom: 14, gap: 10 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  brandGroup: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  logoChip: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  greeting: { fontSize: 12, color: "rgba(255,255,255,0.75)", fontFamily: fontFamily("medium") },
  userName: { fontSize: 16, color: "#FFFFFF", fontFamily: fontFamily("extrabold") },
  actionsRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  roundButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  roundButtonActive: { backgroundColor: "rgba(255,255,255,0.32)" },

  revenueBlock: { gap: 4 },
  revenueLabel: { fontSize: 11, letterSpacing: 1.6, color: "rgba(255,255,255,0.7)", fontFamily: fontFamily("bold") },
  revenueRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  revenueValue: { flexShrink: 1, fontSize: 38, color: "#FFFFFF", letterSpacing: -1, fontFamily: fontFamily("extrabold") },
  revenueValueCompact: { fontSize: 30 },
  trendChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  trendText: { fontSize: 12, color: "#FFFFFF", fontFamily: fontFamily("bold") },
  revenueCaption: { fontSize: 13, color: "rgba(255,255,255,0.75)", fontFamily: fontFamily("medium") },

  statsRow: { flexDirection: "row", gap: 10 },
  statTile: {
    flex: 1,
    gap: 3,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  statTileCompact: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14 },
  statValue: { fontSize: 18, color: "#FFFFFF", fontFamily: fontFamily("extrabold") },
  statValueCompact: { fontSize: 15 },
  statLabel: { fontSize: 11, color: "rgba(255,255,255,0.72)", fontFamily: fontFamily("semibold") },

  // ---- Wide ----
  wideHero: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 28,
    borderRadius: 28,
    padding: 32,
  },
  wideLeft: { gap: 8, flexShrink: 1 },
  wideEyebrow: { fontSize: 12, letterSpacing: 2, color: "rgba(255,255,255,0.7)", fontFamily: fontFamily("bold") },
  wideTitle: { fontSize: 30, color: "#FFFFFF", letterSpacing: -0.5, fontFamily: fontFamily("extrabold") },
  wideSubtitle: { fontSize: 14, color: "rgba(255,255,255,0.8)", fontFamily: fontFamily("medium") },
  wideButtons: { flexDirection: "row", gap: 10, marginTop: 12 },
  whiteButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
  },
  whiteButtonLabel: { fontSize: 14, color: "#27329A", fontFamily: fontFamily("extrabold") },
  ghostButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  ghostButtonLabel: { fontSize: 14, color: "#FFFFFF", fontFamily: fontFamily("bold") },
  wideRight: { width: 300, gap: 8 },
  occupancyHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  occupancyLabel: { fontSize: 11, letterSpacing: 1.6, color: "rgba(255,255,255,0.7)", fontFamily: fontFamily("bold") },
  occupancyPercent: { fontSize: 28, color: "#FFFFFF", fontFamily: fontFamily("extrabold") },
  progressTrack: { height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.18)", overflow: "hidden" },
  progressFill: { height: 10, borderRadius: 5, backgroundColor: "#FFFFFF" },
  occupancyCaption: { fontSize: 13, color: "rgba(255,255,255,0.78)", fontFamily: fontFamily("medium") },
});
