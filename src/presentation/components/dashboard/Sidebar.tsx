import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useSegments } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ticketColors, radius, gradients, ink } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { ConfirmDialog } from "@/presentation/components/ConfirmDialog";
import { useTrial } from "@/presentation/contexts/TrialContext";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { TRIAL_DURATION_DAYS, MONTHLY_PLAN_PRICE } from "@/domain/entities/Subscription";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";

interface NavItem {
  href: "/(tabs)" | "/(tabs)/relatorios" | "/(tabs)/historico" | "/(tabs)/reservas" | "/(tabs)/ajustes";
  segment: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  badge?: number;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

export function Sidebar() {
  const segments = useSegments();
  const activeSegment = segments[segments.length - 1] ?? "index";
  const { trialStatus, daysRemaining } = useTrial();
  const { tickets } = useTickets();
  const { config } = useParkingConfig();
  const { user, logout } = useAuth();
  const isOnTrial = trialStatus ? !trialStatus.subscription.isActive : false;
  const [logoutConfirmVisible, setLogoutConfirmVisible] = useState(false);
  // Um único estado guarda qual item está sob o mouse, em vez de um hook por
  // item — os itens nascem de um .map(), e chamar hooks dentro dele violaria
  // as regras dos hooks quando a lista mudar de tamanho.
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);

  const groups: NavGroup[] = [
    {
      label: "PRINCIPAL",
      items: [
        { href: "/(tabs)", segment: "index", label: "Painel", icon: "grid-outline", badge: tickets.length },
        { href: "/(tabs)/historico", segment: "historico", label: "Histórico", icon: "time-outline" },
      ],
    },
    {
      label: "GESTÃO",
      items: [
        { href: "/(tabs)/relatorios", segment: "relatorios", label: "Relatórios", icon: "bar-chart-outline" },
        { href: "/(tabs)/reservas", segment: "reservas", label: "Reservas", icon: "calendar-outline" },
        { href: "/(tabs)/ajustes", segment: "ajustes", label: "Ajustes", icon: "settings-outline" },
      ],
    },
  ];

  const initial = (user?.email?.trim()?.[0] ?? "?").toUpperCase();

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <BrandLogo size={42} />
        <View style={styles.brandText}>
          <Text style={styles.wordmark} numberOfLines={1}>
            Go Ticket Park
          </Text>
          <Text style={styles.brandSubtitle} numberOfLines={1}>
            {config.name}
          </Text>
        </View>
      </View>

      {groups.map((group) => (
        <View key={group.label}>
          <Text style={styles.sectionLabel}>{group.label}</Text>
          <View style={styles.navList}>
            {group.items.map((item) => {
              const isActive = item.segment === activeSegment || (item.segment === "index" && activeSegment === "(tabs)");
              const isHovered = !isActive && hoveredSegment === item.segment;
              return (
                <Pressable
                  key={item.href}
                  onPress={() => router.push(item.href)}
                  onHoverIn={() => setHoveredSegment(item.segment)}
                  onHoverOut={() => setHoveredSegment(null)}
                  style={[styles.navItem, isActive && styles.navItemActive, isHovered && styles.navItemHovered]}
                >
                  {isActive && (
                    <LinearGradient
                      colors={gradients.signal}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[StyleSheet.absoluteFill, { borderRadius: radius.sm }]}
                    />
                  )}
                  <Ionicons name={item.icon} size={19} color={isActive ? ink : "#B9B5A8"} />
                  <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{item.label}</Text>
                  {item.badge != null && item.badge > 0 && (
                    <View style={[styles.navBadge, isActive && styles.navBadgeActive]}>
                      <Text style={[styles.navBadgeText, isActive && styles.navBadgeTextActive]}>{item.badge}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      <View style={styles.spacer} />

      {isOnTrial && (
        <Pressable
          onPress={() => router.push("/checkout")}
          style={({ pressed }) => [styles.trialWidget, pressed && styles.trialWidgetPressed]}
        >
          <Text style={styles.trialLabel}>PERÍODO GRATUITO</Text>
          <Text style={styles.trialDays}>{daysRemaining} dia(s) restantes</Text>
          <Text style={styles.trialCaption}>Depois, {CURRENCY_FORMATTER.format(MONTHLY_PLAN_PRICE)}/mês</Text>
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
            <Ionicons name="arrow-forward" size={13} color="#FFC933" />
          </View>
        </Pressable>
      )}

      <View style={styles.sidebarFoot}>
        <View style={styles.sidebarFootTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.who}>
            <Text style={styles.whoEmail} numberOfLines={1}>
              {user?.email ?? "Operador"}
            </Text>
            <Text style={styles.whoRole}>Operador</Text>
          </View>
        </View>

        <Pressable
          onPress={() => setLogoutConfirmVisible(true)}
          style={({ pressed }) => [styles.logoutRow, pressed && styles.logoutRowPressed]}
        >
          <Ionicons name="log-out-outline" size={16} color={ticketColors.danger} />
          <Text style={styles.logoutLabel}>Sair da conta</Text>
        </Pressable>
      </View>

      <ConfirmDialog
        visible={logoutConfirmVisible}
        title="Sair da conta"
        message="Deseja realmente sair?"
        confirmLabel="Sair"
        onConfirm={() => {
          setLogoutConfirmVisible(false);
          logout();
        }}
        onCancel={() => setLogoutConfirmVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 250,
    backgroundColor: ink,
    paddingHorizontal: 16,
    paddingVertical: 22,
    gap: 4,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 6,
    marginBottom: 20,
  },
  brandText: {
    flex: 1,
    minWidth: 0,
  },
  wordmark: {
    fontSize: 15,
    fontFamily: fontFamily("extrabold"),
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: 11,
    fontFamily: fontFamily("semibold"),
    color: "#8E8A7E",
    marginTop: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
    letterSpacing: 0.6,
    color: "#6F6B60",
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 8,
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
    borderRadius: radius.sm,
  },
  navItemActive: {
    overflow: "hidden",
  },
  navItemHovered: {
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  navLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: fontFamily("semibold"),
    color: "#B9B5A8",
  },
  navLabelActive: {
    color: ink,
  },
  navBadge: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  navBadgeActive: {
    backgroundColor: "rgba(20,22,27,0.18)",
  },
  navBadgeText: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
    color: "#FFC933",
  },
  navBadgeTextActive: {
    color: ink,
  },
  spacer: {
    flex: 1,
  },
  trialWidget: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: radius.lg,
    padding: 16,
    gap: 4,
    marginBottom: 12,
  },
  trialLabel: {
    fontSize: 10,
    fontFamily: fontFamily("bold"),
    letterSpacing: 1,
    color: "#FFC933",
  },
  trialDays: {
    fontSize: 18,
    fontFamily: fontFamily("extrabold"),
    color: "#FFFFFF",
  },
  trialCaption: {
    fontSize: 12,
    fontFamily: fontFamily("medium"),
    color: "#8E8A7E",
    marginBottom: 8,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: "#FFB020",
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
    fontFamily: fontFamily("bold"),
    color: "#FFC933",
  },
  sidebarFoot: {
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: "rgba(255,255,255,0.06)",
    gap: 10,
  },
  sidebarFootTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: "#FFB020",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ink,
  },
  who: {
    flex: 1,
    minWidth: 0,
  },
  whoEmail: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: "#FFFFFF",
  },
  whoRole: {
    fontSize: 11.5,
    fontFamily: fontFamily("medium"),
    color: "#8E8A7E",
  },
  logoutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    backgroundColor: "rgba(220,38,38,0.16)",
  },
  logoutRowPressed: {
    opacity: 0.7,
  },
  logoutLabel: {
    fontSize: 12.5,
    fontFamily: fontFamily("bold"),
    color: "#FF8A80",
  },
});
