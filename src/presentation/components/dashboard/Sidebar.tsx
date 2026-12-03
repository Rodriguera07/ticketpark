import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useSegments } from "expo-router";
import { ticketColors, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";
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

// RN não tem conceito de transição de CSS — isso aqui só existe de verdade na
// web (react-native-web passa essas chaves direto pro style do navegador).
// Sem isso, hover/active mudavam de cor num corte seco; com, a sidebar
// inteira passa a sensação de resposta "viva" ao mouse em vez de estática.
const webTransition = (Platform.OS === "web"
  ? { transitionProperty: "background-color, color, transform, box-shadow", transitionDuration: "140ms", transitionTimingFunction: "ease-out" }
  : {}) as unknown as ViewStyle;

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
  const [logoutHovered, setLogoutHovered] = useState(false);
  const [trialHovered, setTrialHovered] = useState(false);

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
    <LinearGradient
      colors={[ticketColors.sidebarGradientStart, ticketColors.sidebarGradientEnd]}
      style={styles.container}
    >
      <View style={styles.brandRow}>
        <View style={styles.mark}>
          <BrandLogo size={26} />
        </View>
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
                  style={({ pressed }) => [
                    styles.navItem,
                    webTransition,
                    isActive && styles.navItemActiveBorder,
                    isHovered && styles.navItemHovered,
                    pressed && styles.navItemPressed,
                  ]}
                >
                  {isActive && (
                    // Fundo sólido pedido pelo brief (não gradiente) — os dois
                    // stops iguais fazem o <LinearGradient> já existente
                    // renderizar como preenchimento chapado, sem precisar
                    // trocar o componente.
                    <LinearGradient
                      colors={[ticketColors.accent, ticketColors.accent]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFillObject}
                    />
                  )}
                  <Ionicons
                    name={item.icon}
                    size={19}
                    color={isActive ? "#FFFFFF" : isHovered ? ticketColors.textPrimary : ticketColors.textMuted}
                  />
                  <Text
                    style={[
                      styles.navLabel,
                      isActive && styles.navLabelActive,
                      isHovered && styles.navLabelHovered,
                    ]}
                  >
                    {item.label}
                  </Text>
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
          onHoverIn={() => setTrialHovered(true)}
          onHoverOut={() => setTrialHovered(false)}
          style={({ pressed }) => [
            styles.trialWidget,
            webTransition,
            trialHovered && styles.trialWidgetHovered,
            pressed && styles.trialWidgetPressed,
          ]}
        >
          <Text style={styles.trialLabel}>PERÍODO GRATUITO</Text>
          <Text style={styles.trialDays}>{daysRemaining} dia(s) restantes</Text>
          <Text style={styles.trialCaption}>Depois, {CURRENCY_FORMATTER.format(MONTHLY_PLAN_PRICE)}/mês</Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                webTransition,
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
          onHoverIn={() => setLogoutHovered(true)}
          onHoverOut={() => setLogoutHovered(false)}
          style={({ pressed }) => [
            styles.logoutRow,
            webTransition,
            logoutHovered && styles.logoutRowHovered,
            pressed && styles.logoutRowPressed,
          ]}
        >
          <Ionicons
            name="log-out-outline"
            size={16}
            color={logoutHovered ? ticketColors.dangerSolidText : ticketColors.dangerSolid}
          />
          <Text style={[styles.logoutLabel, logoutHovered && styles.logoutLabelHovered]}>Sair da conta</Text>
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
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 250,
    borderRightWidth: 1,
    borderRightColor: ticketColors.line,
    paddingHorizontal: 16,
    paddingVertical: 22,
    gap: 4,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 6,
    paddingBottom: 18,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: ticketColors.line,
  },
  mark: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    flex: 1,
    minWidth: 0,
  },
  wordmark: {
    fontSize: 15,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: 11,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textFaint,
    marginTop: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1.2,
    color: ticketColors.textFaint,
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
    position: "relative",
    overflow: "hidden",
  },
  // Sem borda no item ativo — o brief pede fundo sólido simples, sem
  // "sombras pesadas"; o preenchimento (`LinearGradient` chapado acima) já
  // basta como destaque.
  navItemActiveBorder: {
    borderWidth: 0,
  },
  navItemHovered: {
    backgroundColor: ticketColors.grayBg,
  },
  navItemPressed: {
    transform: [{ scale: 0.98 }],
  },
  navLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  navLabelHovered: {
    color: ticketColors.textPrimary,
  },
  navLabelActive: {
    color: "#FFFFFF",
  },
  navBadge: {
    backgroundColor: ticketColors.accentMuted,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  navBadgeActive: {
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  navBadgeText: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    color: ticketColors.accent,
  },
  navBadgeTextActive: {
    color: "#FFFFFF",
  },
  spacer: {
    flex: 1,
  },
  trialWidget: {
    backgroundColor: ticketColors.cardAlt,
    borderRadius: radius.lg,
    padding: 16,
    gap: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "transparent",
  },
  trialWidgetHovered: {
    borderColor: ticketColors.accentAlt,
    transform: [{ translateY: -1 }],
  },
  trialLabel: {
    fontSize: 10,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1,
    color: ticketColors.accent,
  },
  trialDays: {
    fontSize: 18,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
  },
  trialCaption: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
    marginBottom: 8,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: ticketColors.grayBg,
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
    fontFamily: bodyFont("bold"),
    color: ticketColors.accent,
  },
  sidebarFoot: {
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: ticketColors.cardAlt,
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
    backgroundColor: ticketColors.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 14,
    fontFamily: titleFont("bold"),
    color: "#FFFFFF",
  },
  who: {
    flex: 1,
    minWidth: 0,
  },
  whoEmail: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  whoRole: {
    fontSize: 11.5,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
  },
  logoutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    backgroundColor: ticketColors.dangerBg,
    borderWidth: 1,
    borderColor: "#EF444440",
  },
  logoutRowHovered: {
    backgroundColor: ticketColors.dangerSolid,
    borderColor: ticketColors.dangerSolid,
  },
  logoutRowPressed: {
    opacity: 0.7,
  },
  logoutLabel: {
    fontSize: 12.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.dangerSolid,
  },
  logoutLabelHovered: {
    color: ticketColors.dangerSolidText,
  },
});
