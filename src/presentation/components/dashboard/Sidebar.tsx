import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useSegments } from "expo-router";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { useTrial } from "@/presentation/contexts/TrialContext";
import { TRIAL_DURATION_DAYS, MONTHLY_PLAN_PRICE } from "@/domain/entities/Subscription";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";

interface NavItem {
  href: "/(tabs)" | "/(tabs)/relatorios" | "/(tabs)/historico" | "/(tabs)/ajustes";
  segment: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

// "Nova entrada" saiu daqui e virou um botão em destaque no cabeçalho do
// Painel (DashboardScreen) — a sidebar foca só na navegação entre telas.
const NAV_ITEMS: NavItem[] = [
  { href: "/(tabs)", segment: "index", label: "Painel", icon: "grid-outline" },
  { href: "/(tabs)/relatorios", segment: "relatorios", label: "Relatórios", icon: "bar-chart-outline" },
  { href: "/(tabs)/historico", segment: "historico", label: "Histórico", icon: "time-outline" },
  { href: "/(tabs)/ajustes", segment: "ajustes", label: "Ajustes", icon: "settings-outline" },
];

export function Sidebar() {
  const segments = useSegments();
  const activeSegment = segments[segments.length - 1] ?? "index";
  const { trialStatus, daysRemaining } = useTrial();
  const isOnTrial = trialStatus ? !trialStatus.subscription.isActive : false;

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.logoBadge}>
          <Text style={styles.logoLetter}>P</Text>
        </View>
        <Text style={styles.wordmark}>
          <Text style={styles.wordmarkTicket}>Ticket</Text>
          <Text style={styles.wordmarkPark}>Park</Text>
        </Text>
      </View>

      <Text style={styles.sectionLabel}>OPERAÇÃO</Text>

      <View style={styles.navList}>
        {NAV_ITEMS.map((item) => {
          const isActive = item.segment === activeSegment || (item.segment === "index" && activeSegment === "(tabs)");
          return (
            <Pressable
              key={item.href}
              onPress={() => router.push(item.href)}
              style={[styles.navItem, isActive && styles.navItemActive]}
            >
              <Ionicons
                name={item.icon}
                size={20}
                color={isActive ? ticketColors.accentText : "rgba(244, 239, 226, 0.6)"}
              />
              <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.spacer} />

      {isOnTrial && (
        <Pressable
          onPress={() => router.push("/checkout")}
          style={({ pressed }) => [styles.trialWidget, pressed && styles.trialWidgetPressed]}
        >
          <Text style={styles.trialLabel}>PERÍODO GRATUITO</Text>
          <Text style={styles.trialDays}>{daysRemaining} dia(s) restantes</Text>
          <Text style={styles.trialCaption}>
            Depois, {CURRENCY_FORMATTER.format(MONTHLY_PLAN_PRICE)}/mês
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.max(0, Math.min(1, daysRemaining / TRIAL_DURATION_DAYS)) * 100}%` },
              ]}
            />
          </View>
          <View style={styles.trialCta}>
            <Text style={styles.trialCtaLabel}>Ativar agora</Text>
            <Ionicons name="arrow-forward" size={13} color={ticketColors.accent} />
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 240,
    backgroundColor: "#0E1A24",
    paddingHorizontal: 20,
    paddingVertical: 28,
    gap: 8,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 32,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: ticketColors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  logoLetter: {
    fontSize: 17,
    fontWeight: "800",
    color: ticketColors.accentText,
  },
  wordmark: {
    fontSize: 18,
    fontWeight: "700",
  },
  wordmarkTicket: {
    color: "#F5F5F0",
  },
  wordmarkPark: {
    color: ticketColors.accent,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: "rgba(244, 239, 226, 0.35)",
    marginBottom: 4,
  },
  navList: {
    gap: 2,
  },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
  },
  navItemActive: {
    backgroundColor: ticketColors.accent,
  },
  navLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "rgba(244, 239, 226, 0.7)",
  },
  navLabelActive: {
    color: ticketColors.accentText,
    fontWeight: "700",
  },
  spacer: {
    flex: 1,
  },
  trialWidget: {
    backgroundColor: "rgba(244, 239, 226, 0.06)",
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  trialLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    color: ticketColors.accent,
  },
  trialDays: {
    fontSize: 18,
    fontWeight: "800",
    color: "#F5F5F0",
  },
  trialCaption: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.5)",
    marginBottom: 8,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(244, 239, 226, 0.12)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: ticketColors.accent,
  },
  trialWidgetPressed: {
    opacity: 0.8,
  },
  trialCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 10,
  },
  trialCtaLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: ticketColors.accent,
  },
});
