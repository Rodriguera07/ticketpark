import { ReactNode, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont } from "@/presentation/theme/fonts";
import { NotificationBell } from "@/presentation/components/NotificationBell";

interface TopbarPrimaryAction {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}

interface TopbarProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  unreadCount: number;
  onPressNotifications: () => void;
  // Atualização automática em segundo plano já existe (poll de alguns
  // segundos no TicketsContext/ReservationsContext), mas o operador pode
  // querer forçar na hora em vez de esperar o próximo ciclo.
  onRefresh?: () => Promise<void> | void;
  primaryAction?: TopbarPrimaryAction;
  extra?: ReactNode;
}

function todayLabel(): string {
  const label = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// Cabeçalho compartilhado pelas telas do painel web largo (Painel,
// Relatórios, Histórico, Reservas, Ajustes) — cada tela decide o que exibe
// (busca, ação primária) via props, mas o cromo (altura, bordas, ícones)
// fica idêntico em todas.
export function Topbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Buscar por placa, modelo ou vaga...",
  unreadCount,
  onPressNotifications,
  onRefresh,
  primaryAction,
  extra,
}: TopbarProps) {
  const showSearch = onSearchChange != null;
  const [bellHovered, setBellHovered] = useState(false);
  const [primaryHovered, setPrimaryHovered] = useState(false);
  const [refreshHovered, setRefreshHovered] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefreshPress() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh?.();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <View style={styles.bar}>
      {showSearch ? (
        <View style={styles.search}>
          <Ionicons name="search-outline" size={18} color={ticketColors.textFaint} />
          <TextInput
            value={searchValue}
            onChangeText={onSearchChange}
            placeholder={searchPlaceholder}
            placeholderTextColor={ticketColors.textFaint}
            autoCapitalize="characters"
            returnKeyType="search"
            style={styles.searchInput}
          />
        </View>
      ) : (
        <View style={styles.spacer} />
      )}

      <View style={styles.right}>
        <View style={styles.dateGroup}>
          <Ionicons name="calendar-outline" size={16} color={ticketColors.textFaint} />
          <Text style={styles.dateLabel}>{todayLabel()}</Text>
        </View>

        {extra}

        {onRefresh && (
          <Pressable
            style={[styles.iconButton, refreshHovered && styles.iconButtonHovered]}
            onPress={handleRefreshPress}
            onHoverIn={() => setRefreshHovered(true)}
            onHoverOut={() => setRefreshHovered(false)}
            disabled={refreshing}
            accessibilityRole="button"
            accessibilityLabel="Atualizar"
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={ticketColors.textMuted} />
            ) : (
              <Ionicons name="refresh-outline" size={19} color={ticketColors.textMuted} />
            )}
          </Pressable>
        )}

        <Pressable
          style={[styles.iconButton, bellHovered && styles.iconButtonHovered]}
          onHoverIn={() => setBellHovered(true)}
          onHoverOut={() => setBellHovered(false)}
        >
          <NotificationBell size={19} unreadCount={unreadCount} onPress={onPressNotifications} color={ticketColors.textMuted} />
        </Pressable>

        {primaryAction && (
          <Pressable
            style={[styles.primaryButton, primaryHovered && styles.primaryButtonHovered]}
            onPress={primaryAction.onPress}
            onHoverIn={() => setPrimaryHovered(true)}
            onHoverOut={() => setPrimaryHovered(false)}
          >
            <Ionicons name={primaryAction.icon} size={17} color={ticketColors.accentText} />
            <Text style={styles.primaryButtonLabel}>{primaryAction.label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 74,
    backgroundColor: ticketColors.card,
    borderBottomWidth: 1,
    borderBottomColor: ticketColors.line,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingHorizontal: 28,
  },
  search: {
    flex: 1,
    maxWidth: 420,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: bodyFont("regular"),
    color: ticketColors.textPrimary,
  },
  spacer: {
    flex: 1,
  },
  right: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  dateGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  dateLabel: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: radius.lg,
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonHovered: {
    backgroundColor: ticketColors.cardAlt,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: radius.lg,
    backgroundColor: ticketColors.accent,
  },
  primaryButtonHovered: {
    opacity: 0.88,
  },
  primaryButtonLabel: {
    fontSize: 14,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.accentText,
  },
});
