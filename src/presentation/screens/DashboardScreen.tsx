import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { DashboardStatCard } from "@/presentation/components/dashboard/DashboardStatCard";
import { DashboardVehicleCard } from "@/presentation/components/dashboard/DashboardVehicleCard";
import { RecentExitsPanel } from "@/presentation/components/dashboard/RecentExitsPanel";
import { UpcomingReservationsPanel } from "@/presentation/components/dashboard/UpcomingReservationsPanel";
import { useTrial } from "@/presentation/contexts/TrialContext";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useReservations } from "@/presentation/contexts/ReservationsContext";
import { useNotifications } from "@/presentation/contexts/NotificationsContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useResponsiveLayout } from "@/presentation/contexts/ResponsiveLayoutContext";
import { NotificationBell } from "@/presentation/components/NotificationBell";
import { NotificationsPanel } from "@/presentation/components/NotificationsPanel";
import { ConfirmDialog } from "@/presentation/components/ConfirmDialog";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { Ticket } from "@/domain/entities/Ticket";
import { Reservation } from "@/domain/entities/Reservation";
import { APP_NAME, CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDurationMinutes, formatElapsed } from "@/shared/utils/formatters";
import { showAlert } from "@/shared/utils/alert";

const SIDEBAR_WIDTH = 240;
const RECENT_PANEL_WIDTH = 320;

function getParkingInitials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("") || "P"
  );
}

export function DashboardScreen() {
  const { trialStatus, daysRemaining } = useTrial();
  const {
    tickets,
    loading,
    todayRevenue,
    todayExitsCount,
    averageStayMinutes,
    lastExitAt,
    recentExits,
    finalizingId,
    cancelingEntryId,
    finalizeTicket,
    cancelEntry,
    reprintReceipt,
    printEntryReceipt,
  } = useTickets();
  const { config } = useParkingConfig();
  const { reservations, printReservationReceipt } = useReservations();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [query, setQuery] = useState("");
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [cancelingTicket, setCancelingTicket] = useState<Ticket | null>(null);
  const { width } = useWindowDimensions();
  const { isWideWeb } = useResponsiveLayout();

  // Na web larga, sobra espaço com a sidebar + painel de saídas recentes já
  // descontados, então a grade de veículos pode ganhar mais colunas. No app
  // nativo e na web estreita (barra de abas) mantemos sempre 1 coluna.
  const availableContentWidth = width - SIDEBAR_WIDTH - RECENT_PANEL_WIDTH;
  const numColumns = !isWideWeb ? 1 : availableContentWidth >= 1300 ? 3 : availableContentWidth >= 760 ? 2 : 1;

  const isOnTrial = trialStatus ? !trialStatus.subscription.isActive : false;

  const filteredTickets = useMemo(() => {
    const normalized = query.trim().toUpperCase();
    if (!normalized) return tickets;

    return tickets.filter(
      (ticket) =>
        ticket.plate.toUpperCase().includes(normalized) ||
        ticket.vehicleModel?.toUpperCase().includes(normalized)
    );
  }, [tickets, query]);

  const { motorcycleCount, carCount } = useMemo(
    () => ({
      motorcycleCount: tickets.filter((ticket) => ticket.vehicleType === "motorcycle").length,
      carCount: tickets.filter((ticket) => ticket.vehicleType === "car").length,
    }),
    [tickets]
  );

  const occupancyCaption = useMemo(() => {
    const parts: string[] = [];
    if (motorcycleCount > 0) parts.push(`${motorcycleCount} moto${motorcycleCount === 1 ? "" : "s"}`);
    if (carCount > 0) parts.push(`${carCount} carro${carCount === 1 ? "" : "s"}`);
    return parts.length > 0 ? parts.join(" · ") : "Pátio vazio no momento";
  }, [motorcycleCount, carCount]);

  const handleFinalize = (ticket: Ticket) => {
    finalizeTicket(ticket.id);
  };

  const handleCancelEntry = (ticket: Ticket) => {
    setCancelingTicket(ticket);
  };

  const handleConfirmCancelEntry = () => {
    if (!cancelingTicket) return;
    const ticketId = cancelingTicket.id;
    setCancelingTicket(null);
    cancelEntry(ticketId);
  };

  const handleReprint = async (ticket: Ticket) => {
    const current = await reprintReceipt(ticket.id);
    const result = await printEntryReceipt(current);
    showAlert("Comprovante", result.message);
  };

  const handlePrintReservation = async (reservation: Reservation) => {
    const result = await printReservationReceipt(reservation);
    showAlert("Comprovante", result.message);
  };

  const vehicleGrid = (
    <FlatList
      key={`cols-${numColumns}`}
      data={filteredTickets}
      keyExtractor={(item) => item.id}
      numColumns={numColumns}
      columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
      contentContainerStyle={styles.listContent}
      ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
      renderItem={({ item }) => (
        <DashboardVehicleCard
          ticket={item}
          finalizing={finalizingId === item.id}
          canceling={cancelingEntryId === item.id}
          onFinalize={() => handleFinalize(item)}
          onReprint={() => handleReprint(item)}
          onCancelEntry={() => handleCancelEntry(item)}
        />
      )}
      ListHeaderComponent={
        <View style={styles.headerArea}>
          {isWideWeb ? (
            <View style={styles.titleRow}>
              <View>
                <Text style={styles.greeting}>Bem-vindo de volta,</Text>
                <Text style={styles.title}>Painel do pátio</Text>
              </View>

              <View style={styles.headerActionsRow}>
                <NotificationBell
                  size={20}
                  unreadCount={unreadCount}
                  onPress={() => setNotificationsVisible(true)}
                  style={styles.iconButton}
                />

                <Pressable style={styles.parkingBadge} onPress={() => router.push("/(tabs)/ajustes")}>
                  <Text style={styles.parkingBadgeText} numberOfLines={1}>
                    {config.name}
                  </Text>
                  <View style={styles.parkingAvatar}>
                    <Text style={styles.parkingAvatarText}>{getParkingInitials(config.name)}</Text>
                  </View>
                </Pressable>

                <Pressable style={styles.newEntryButton} onPress={() => router.push("/(tabs)/entrada")}>
                  <Ionicons name="add" size={18} color={ticketColors.accentText} />
                  <Text style={styles.newEntryButtonLabel}>Nova entrada</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.mobileTopBar}>
              <View style={styles.mobileBrandRow}>
                <BrandLogo size={36} />
                <View>
                  <Text style={styles.mobileBrand}>{APP_NAME}</Text>
                  <Text style={styles.title}>Painel</Text>
                </View>
              </View>

              <View style={styles.mobileActionsRow}>
                <Pressable hitSlop={8} onPress={() => router.push("/(tabs)/reservas")}>
                  <Ionicons name="calendar-outline" size={22} color="#F5F5F0" />
                </Pressable>
                <NotificationBell size={22} unreadCount={unreadCount} onPress={() => setNotificationsVisible(true)} />
                <Pressable hitSlop={8} onPress={() => router.push("/(tabs)/ajustes")}>
                  <Ionicons name="person-circle-outline" size={24} color="#F5F5F0" />
                </Pressable>
              </View>
            </View>
          )}

          {!isWideWeb && isOnTrial && (
            <View style={styles.trialBanner}>
              <Ionicons name="time-outline" size={20} color={ticketColors.accent} />
              <View style={styles.trialTextGroup}>
                <Text style={styles.trialTitle}>
                  {daysRemaining > 0 ? `${daysRemaining} dias grátis restantes` : "Seu período gratuito terminou"}
                </Text>
                <Text style={styles.trialSubtitle}>Ative o plano e não perca o histórico</Text>
              </View>
              <Pressable style={styles.trialButton} onPress={() => router.push("/checkout")}>
                <Text style={styles.trialButtonLabel}>Ativar</Text>
              </Pressable>
            </View>
          )}

          {!isWideWeb && reservations.length > 0 && (
            <UpcomingReservationsPanel reservations={reservations} onPrint={handlePrintReservation} />
          )}

          <View style={styles.statsRow}>
            <DashboardStatCard
              icon="car-outline"
              label="No pátio agora"
              value={String(tickets.length)}
              caption={occupancyCaption}
              style={!isWideWeb ? styles.statCardHalf : undefined}
            />
            <DashboardStatCard
              icon="wallet-outline"
              label="Faturamento acumulado"
              value={CURRENCY_FORMATTER.format(todayRevenue)}
              caption={`Hoje · ${todayExitsCount} saída${todayExitsCount === 1 ? "" : "s"} registrada${todayExitsCount === 1 ? "" : "s"}`}
              highlighted
              style={!isWideWeb ? styles.statCardHalf : undefined}
            />
            {isWideWeb && (
              <DashboardStatCard
                icon="time-outline"
                label="Permanência média"
                value={averageStayMinutes != null ? formatDurationMinutes(averageStayMinutes) : "—"}
                caption={lastExitAt ? `Última saída há ${formatElapsed(lastExitAt)}` : "Nenhuma saída hoje"}
              />
            )}
          </View>

          <View style={styles.searchWrapper}>
            <Ionicons name="search-outline" size={20} color={ticketColors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar por placa ou modelo..."
              placeholderTextColor={ticketColors.textFaint}
              autoCapitalize="characters"
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={ticketColors.textMuted} />
              </Pressable>
            )}
          </View>

          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Veículos no pátio</Text>
            <View style={styles.activeCountBadge}>
              <Text style={styles.activeCountText}>{tickets.length} ATIVOS</Text>
            </View>
          </View>
        </View>
      }
      ListEmptyComponent={
        !loading ? (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={32} color={ticketColors.textFaint} />
            <Text style={styles.emptyText}>
              {tickets.length === 0 ? "Nenhum veículo no pátio" : "Nenhum veículo encontrado"}
            </Text>
          </View>
        ) : null
      }
    />
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      {isWideWeb ? (
        <View style={styles.wideRow}>
          <View style={styles.wideMain}>{vehicleGrid}</View>
          <View style={styles.widePanel}>
            <RecentExitsPanel tickets={recentExits} />
            {reservations.length > 0 && (
              <UpcomingReservationsPanel
                reservations={reservations}
                onPrint={handlePrintReservation}
                style={styles.wideReservationsPanel}
              />
            )}
          </View>
        </View>
      ) : (
        vehicleGrid
      )}

      <NotificationsPanel
        visible={notificationsVisible}
        notifications={notifications}
        onClose={() => setNotificationsVisible(false)}
        onMarkRead={markRead}
        onMarkAllRead={markAllRead}
      />

      <ConfirmDialog
        visible={cancelingTicket != null}
        title="Cancelar check-in"
        message={`Cancelar a entrada de ${cancelingTicket?.plate ?? ""}? Não será contabilizado no histórico nem nos relatórios.`}
        confirmLabel="Cancelar check-in"
        cancelLabel="Voltar"
        onConfirm={handleConfirmCancelEntry}
        onCancel={() => setCancelingTicket(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  wideRow: {
    flex: 1,
    flexDirection: "row",
  },
  wideMain: {
    flex: 1,
  },
  widePanel: {
    paddingTop: 16,
    paddingRight: 24,
    gap: 24,
  },
  wideReservationsPanel: {
    width: 320,
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  columnWrapper: {
    gap: 16,
  },
  headerArea: {
    gap: 16,
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 12,
  },
  greeting: {
    fontSize: 14,
    fontWeight: "500",
    color: ticketColors.link,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#F5F5F0",
    marginTop: 2,
  },
  headerActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(244, 239, 226, 0.08)",
  },
  parkingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(244, 239, 226, 0.1)",
    borderRadius: 999,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 4,
    maxWidth: 220,
  },
  parkingBadgeText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#F5F5F0",
    flexShrink: 1,
  },
  parkingAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: ticketColors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  parkingAvatarText: {
    fontSize: 12,
    fontWeight: "800",
    color: ticketColors.accentText,
  },
  newEntryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: ticketColors.accent,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 40,
  },
  newEntryButtonLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.accentText,
  },
  mobileTopBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mobileBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  mobileBrand: {
    fontSize: 13,
    fontWeight: "600",
    color: ticketColors.link,
  },
  mobileActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  trialBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(244, 239, 226, 0.08)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  trialTextGroup: {
    flex: 1,
    gap: 2,
  },
  trialTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#F5F5F0",
  },
  trialSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.55)",
  },
  trialButton: {
    backgroundColor: ticketColors.accent,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  trialButtonLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: ticketColors.accentText,
  },
  statsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  statCardHalf: {
    flexBasis: "45%",
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 52,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  searchInput: {
    flex: 1,
    color: ticketColors.textPrimary,
    fontSize: 15,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#F5F5F0",
  },
  activeCountBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(244, 239, 226, 0.3)",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activeCountText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    color: "rgba(244, 239, 226, 0.8)",
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 48,
  },
  emptyText: {
    fontSize: 15,
    color: ticketColors.textFaint,
  },
});
