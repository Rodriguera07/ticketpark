import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ticketColors, cardShadow, radius, DASHBOARD_MAX_WIDTH } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";
import { DashboardStatCard, StatCardTrend } from "@/presentation/components/dashboard/DashboardStatCard";
import { DashboardVehicleCard } from "@/presentation/components/dashboard/DashboardVehicleCard";
import { VehicleHistorySheet } from "@/presentation/components/dashboard/VehicleHistorySheet";
import { VehiclesEmptyState } from "@/presentation/components/dashboard/VehiclesEmptyState";
import { OccupancyRing } from "@/presentation/components/dashboard/OccupancyRing";
import { PermanenceSimulatorCard } from "@/presentation/components/dashboard/PermanenceSimulatorCard";
import { TodaySummaryCard } from "@/presentation/components/dashboard/TodaySummaryCard";
import { RecentExitsPanel } from "@/presentation/components/dashboard/RecentExitsPanel";
import { UpcomingReservationsPanel } from "@/presentation/components/dashboard/UpcomingReservationsPanel";
import { Topbar } from "@/presentation/components/dashboard/Topbar";
import { useTrial } from "@/presentation/contexts/TrialContext";
import { TicketFinalizePersistError, useTickets } from "@/presentation/contexts/TicketsContext";
import { useReservations } from "@/presentation/contexts/ReservationsContext";
import { useNotifications } from "@/presentation/contexts/NotificationsContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useResponsiveLayout } from "@/presentation/contexts/ResponsiveLayoutContext";
import { NotificationBell } from "@/presentation/components/NotificationBell";
import { NotificationsPanel } from "@/presentation/components/NotificationsPanel";
import { ConfirmDialog } from "@/presentation/components/ConfirmDialog";
import { PaymentMethodSheet } from "@/presentation/components/PaymentMethodSheet";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { PaymentMethod, Ticket } from "@/domain/entities/Ticket";
import { Reservation } from "@/domain/entities/Reservation";
import { APP_NAME, CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDurationMinutes, formatElapsed, normalizePlate } from "@/shared/utils/formatters";
import { getMonthlyRevenueSeries, MonthlyRevenuePoint } from "@/shared/utils/monthlyRevenue";
import { useToast } from "@/presentation/contexts/ToastContext";
import { showAlert } from "@/shared/utils/alert";

export function DashboardScreen() {
  const { trialStatus, daysRemaining } = useTrial();
  const {
    tickets,
    loading,
    todayRevenue,
    yesterdayRevenue,
    todayEntriesCount,
    todayExitsCount,
    averageStayMinutes,
    lastExitAt,
    recentExits,
    returningPlates,
    finalizingIds,
    cancelingEntryId,
    finalizeTicket,
    finalizeTickets,
    cancelEntry,
    reprintReceipt,
    printEntryReceipt,
    getPeriodReport,
    refresh: refreshTickets,
  } = useTickets();
  const { config } = useParkingConfig();
  const { reservations, printReservationReceipt, refresh: refreshReservations } = useReservations();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [query, setQuery] = useState("");
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [mobileRefreshing, setMobileRefreshing] = useState(false);
  const [cancelingTicket, setCancelingTicket] = useState<Ticket | null>(null);
  const [paymentSheetTicket, setPaymentSheetTicket] = useState<Ticket | null>(null);
  const [historyTicket, setHistoryTicket] = useState<Ticket | null>(null);
  const [selectedTicketIds, setSelectedTicketIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [bulkFinalizing, setBulkFinalizing] = useState(false);
  const [bulkConfirmVisible, setBulkConfirmVisible] = useState(false);
  const [monthlySeries, setMonthlySeries] = useState<MonthlyRevenuePoint[]>([]);
  const { isWideWeb } = useResponsiveLayout();
  const { showToast } = useToast();
  const { width: windowWidth } = useWindowDimensions();
  // Na faixa de tablet (sidebar já ativa, mas sem largura de desktop de
  // verdade), a coluna lateral de 340px ao lado da principal deixa pouco
  // espaço pra tabela/gráfico — empilha em vez de dividir a linha.
  const isTabletWidth = isWideWeb && windowWidth < 1180;

  const isOnTrial = trialStatus ? !trialStatus.subscription.isActive : false;

  // Ordenado por horário de entrada (mais antigo primeiro) pra bater com a
  // ordem física de chegada no pátio — evita confundir o operador sobre quem
  // chegou antes.
  const filteredTickets = useMemo(() => {
    const normalized = query.trim().toUpperCase();
    const base = normalized
      ? tickets.filter(
          (ticket) =>
            ticket.plate.toUpperCase().includes(normalized) ||
            ticket.vehicleModel?.toUpperCase().includes(normalized)
        )
      : tickets;

    return [...base].sort((a, b) => new Date(a.entryTime).getTime() - new Date(b.entryTime).getTime());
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

  const freeSpots = Math.max(0, config.totalSpots - tickets.length);
  const averageTicketToday = todayExitsCount > 0 ? todayRevenue / todayExitsCount : null;

  // Tendência real (não mockada) do faturamento de hoje vs. ontem — omitida
  // quando não há faturamento ontem pra comparar (a variação percentual não
  // faria sentido) ou quando a mudança arredonda pra 0%.
  const revenueTrend = useMemo<StatCardTrend | undefined>(() => {
    if (yesterdayRevenue <= 0) return undefined;
    const changePercent = Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100);
    if (changePercent === 0) return undefined;
    return {
      direction: changePercent > 0 ? "up" : "down",
      label: `${changePercent > 0 ? "+" : ""}${changePercent}%`,
    };
  }, [todayRevenue, yesterdayRevenue]);

  // Série dos últimos 6 meses (pro gráfico) só existe na web larga —
  // reconsulta quando uma saída é registrada hoje, pra manter em sincronia
  // com o pátio.
  useEffect(() => {
    if (!isWideWeb) return;
    let cancelled = false;

    (async () => {
      try {
        const series = await getMonthlyRevenueSeries(getPeriodReport);
        if (cancelled) return;
        setMonthlySeries(series);
      } catch {
        // Pode disparar no instante entre montar (tabs) e o redirecionamento
        // pra /auth quando não há sessão ainda — inofensivo, ignora.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isWideWeb, getPeriodReport, todayExitsCount]);

  // Mantém a seleção só com tickets que ainda estão no pátio — sem isso, um
  // veículo selecionado que já saiu (por essa aba ou por outro dispositivo)
  // deixava a barra de seleção com uma contagem fantasma.
  useEffect(() => {
    setSelectedTicketIds((current) => current.filter((id) => tickets.some((ticket) => ticket.id === id)));
  }, [tickets]);

  const handleFinalize = (ticket: Ticket) => {
    setPaymentSheetTicket(ticket);
  };

  const handleSelectPaymentMethod = async (method: PaymentMethod, useCieloTerminal: boolean) => {
    const ticket = paymentSheetTicket;
    setPaymentSheetTicket(null);
    if (!ticket) return;

    try {
      await finalizeTicket(ticket.id, method, useCieloTerminal);
    } catch (error) {
      showAlert(
        error instanceof TicketFinalizePersistError ? "Atenção: pagamento já cobrado" : "Pagamento não concluído",
        error instanceof Error ? error.message : "Não foi possível confirmar o pagamento na maquininha."
      );
    }
  };

  const handleSkipPaymentMethod = async () => {
    const ticket = paymentSheetTicket;
    setPaymentSheetTicket(null);
    if (!ticket) return;

    try {
      await finalizeTicket(ticket.id, null);
    } catch (error) {
      showAlert("Não foi possível dar saída", error instanceof Error ? error.message : "Tente novamente.");
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedTicketIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const handleToggleSelectAll = () => {
    setSelectedTicketIds((current) =>
      current.length === filteredTickets.length ? [] : filteredTickets.map((ticket) => ticket.id)
    );
  };

  const handleClearSelection = () => {
    setSelectedTicketIds([]);
    setSelectionMode(false);
  };

  const handleToggleSelectionMode = () => {
    setSelectionMode((current) => {
      const next = !current;
      if (!next) setSelectedTicketIds([]);
      return next;
    });
  };

  const handleBulkFinalizeRequest = () => setBulkConfirmVisible(true);

  const handleConfirmBulkFinalize = async () => {
    setBulkConfirmVisible(false);
    const ids = selectedTicketIds;
    setBulkFinalizing(true);
    try {
      await finalizeTickets(ids);
      setSelectedTicketIds([]);
      setSelectionMode(false);
    } catch (error) {
      showAlert(
        "Check-out em lote não concluído",
        error instanceof Error ? error.message : "Não foi possível dar saída nos veículos selecionados."
      );
    } finally {
      setBulkFinalizing(false);
    }
  };

  const handleCancelEntry = (ticket: Ticket) => {
    setCancelingTicket(ticket);
  };

  const handleConfirmCancelEntry = async () => {
    if (!cancelingTicket) return;
    const ticketId = cancelingTicket.id;
    setCancelingTicket(null);
    try {
      await cancelEntry(ticketId);
    } catch (error) {
      showAlert("Não foi possível cancelar", error instanceof Error ? error.message : "Tente novamente.");
    }
  };

  const handleReprint = async (ticket: Ticket) => {
    try {
      const current = await reprintReceipt(ticket.id);
      const result = await printEntryReceipt(current);
      showToast(result.message, result.success ? "success" : "error");
    } catch (error) {
      showAlert("Não foi possível reimprimir", error instanceof Error ? error.message : "Tente novamente.");
    }
  };

  const handlePrintReservation = async (reservation: Reservation) => {
    const result = await printReservationReceipt(reservation);
    showToast(result.message, result.success ? "success" : "error");
  };

  const handleOpenHistory = (ticket: Ticket) => setHistoryTicket(ticket);

  // Leva pra Reservas com placa/modelo/tipo já preenchidos — o operador só
  // escolhe a data e confirma, sem redigitar o que já estava no bilhete.
  const handleReserveFromHistory = (ticket: Ticket) => {
    setHistoryTicket(null);
    router.push({
      pathname: "/(tabs)/reservas",
      params: {
        prefillPlate: ticket.plate,
        prefillModel: ticket.vehicleModel ?? "",
        prefillVehicleType: ticket.vehicleType,
      },
    });
  };

  const handleManualRefresh = async () => {
    await Promise.all([refreshTickets(), refreshReservations()]);
  };

  const handleMobileRefreshPress = async () => {
    if (mobileRefreshing) return;
    setMobileRefreshing(true);
    try {
      await handleManualRefresh();
    } finally {
      setMobileRefreshing(false);
    }
  };

  if (isWideWeb) {
    return (
      <PageBackground>
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <Topbar
          searchValue={query}
          onSearchChange={setQuery}
          unreadCount={unreadCount}
          onPressNotifications={() => setNotificationsVisible(true)}
          onRefresh={handleManualRefresh}
          primaryAction={{ label: "Novo check-in", icon: "add", onPress: () => router.push("/(tabs)/entrada") }}
        />

        <ScrollView contentContainerStyle={styles.wideContent}>
          <View style={styles.pageHead}>
            <Text style={styles.pageTitle}>Painel do pátio</Text>
            <Text style={styles.pageSubtitle}>Confira o movimento do seu estacionamento hoje</Text>
          </View>

          <View style={styles.kpisRow}>
            <DashboardStatCard
              icon="car-outline"
              label="Veículos no pátio"
              value={String(tickets.length)}
              caption={occupancyCaption}
              tone="blue"
            />
            <DashboardStatCard
              icon="checkmark-done-outline"
              label="Vagas livres"
              value={String(freeSpots)}
              caption={`de ${config.totalSpots} vagas totais`}
              tone="green"
            />
            <DashboardStatCard
              icon="wallet-outline"
              label="Faturamento hoje"
              value={CURRENCY_FORMATTER.format(todayRevenue)}
              caption={`${todayExitsCount} saída${todayExitsCount === 1 ? "" : "s"} registrada${todayExitsCount === 1 ? "" : "s"}`}
              tone="violet"
              trend={revenueTrend}
              sparkline={monthlySeries.length > 1 ? monthlySeries.map((point) => point.revenue) : undefined}
            />
            <DashboardStatCard
              icon="pricetag-outline"
              label="Ticket médio"
              value={averageTicketToday != null ? CURRENCY_FORMATTER.format(averageTicketToday) : "—"}
              caption={lastExitAt ? `Última saída há ${formatElapsed(lastExitAt)}` : "Nenhuma saída hoje"}
              tone="amber"
            />
          </View>

          <View style={styles.vehiclesSection}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>Veículos no pátio</Text>
                <Text style={styles.sectionSubtitle}>
                  {filteredTickets.length} veículo{filteredTickets.length === 1 ? "" : "s"} estacionado
                  {filteredTickets.length === 1 ? "" : "s"} agora · ordenados por entrada
                </Text>
              </View>

              {filteredTickets.length > 0 && (
                <Pressable
                  onPress={handleToggleSelectionMode}
                  style={({ pressed }) => [styles.selectToggleButton, pressed && styles.buttonPressed]}
                >
                  <Ionicons
                    name={selectionMode ? "close-circle-outline" : "checkbox-outline"}
                    size={16}
                    color={selectionMode ? ticketColors.accent : ticketColors.textMuted}
                  />
                  <Text style={[styles.selectToggleLabel, selectionMode && styles.selectToggleLabelActive]}>
                    {selectionMode ? "Cancelar seleção" : "Selecionar"}
                  </Text>
                </Pressable>
              )}
            </View>

            {selectionMode && (
              <View style={styles.bulkToolbar}>
                <View style={styles.bulkToolbarTextGroup}>
                  <Text style={styles.bulkToolbarCount}>
                    {selectedTicketIds.length} selecionado{selectedTicketIds.length === 1 ? "" : "s"}
                  </Text>
                  <Pressable onPress={handleToggleSelectAll} hitSlop={6}>
                    <Text style={styles.bulkToolbarLink}>
                      {selectedTicketIds.length === filteredTickets.length ? "Limpar seleção" : "Selecionar todos"}
                    </Text>
                  </Pressable>
                </View>
                <Pressable
                  onPress={handleBulkFinalizeRequest}
                  disabled={bulkFinalizing || selectedTicketIds.length === 0}
                  style={({ pressed }) => [
                    styles.bulkToolbarButton,
                    (pressed || selectedTicketIds.length === 0) && styles.buttonPressed,
                  ]}
                >
                  {bulkFinalizing ? (
                    <ActivityIndicator color={ticketColors.accentText} />
                  ) : (
                    <>
                      <Ionicons name="exit-outline" size={15} color={ticketColors.accentText} />
                      <Text style={styles.bulkToolbarButtonLabel}>Check-out em lote</Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}

            {filteredTickets.length === 0 ? (
              <VehiclesEmptyState variant={tickets.length === 0 ? "no-vehicles" : "no-results"} />
            ) : (
              <View style={styles.vehicleGrid}>
                {filteredTickets.map((ticket) => (
                  <View key={ticket.id} style={styles.vehicleGridItem}>
                    <DashboardVehicleCard
                      ticket={ticket}
                      finalizing={finalizingIds.includes(ticket.id)}
                      canceling={cancelingEntryId === ticket.id}
                      onFinalize={() => handleFinalize(ticket)}
                      onReprint={() => handleReprint(ticket)}
                      onCancelEntry={() => handleCancelEntry(ticket)}
                      selectable={selectionMode}
                      selected={selectedTicketIds.includes(ticket.id)}
                      onToggleSelect={() => handleToggleSelect(ticket.id)}
                      onOpenHistory={() => handleOpenHistory(ticket)}
                      isReturning={returningPlates.has(normalizePlate(ticket.plate))}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={[styles.splitRow, isTabletWidth && styles.splitRowStacked]}>
            <View style={styles.insightCell}>
              <OccupancyRing occupied={tickets.length} totalSpots={config.totalSpots} />
            </View>
            <View style={styles.insightCell}>
              <PermanenceSimulatorCard
                carPeriodRate={config.carPeriodRate}
                motorcyclePeriodRate={config.motorcyclePeriodRate}
                periodDurationMinutes={config.periodDurationMinutes}
                carRate={config.carRate}
                motorcycleRate={config.motorcycleRate}
              />
            </View>
            <View style={styles.insightCell}>
              <TodaySummaryCard
                entriesCount={todayEntriesCount}
                exitsCount={todayExitsCount}
                averageTicket={averageTicketToday}
                averageStayMinutes={averageStayMinutes}
                activeReservationsCount={reservations.length}
              />
            </View>
          </View>

          <View style={[styles.splitRow, isTabletWidth && styles.splitRowStacked]}>
            <RecentExitsPanel tickets={recentExits} style={styles.pairPanel} />
            <UpcomingReservationsPanel
              reservations={reservations}
              onPrint={handlePrintReservation}
              style={styles.pairPanel}
            />
          </View>
        </ScrollView>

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

        <ConfirmDialog
          visible={bulkConfirmVisible}
          title="Check-out em lote (dinheiro)"
          message={`Dar saída em ${selectedTicketIds.length} veículo${selectedTicketIds.length === 1 ? "" : "s"} selecionado${selectedTicketIds.length === 1 ? "" : "s"}, considerando pagamento em dinheiro? Saídas pagas em Pix/cartão devem ser finalizadas individualmente na maquininha.`}
          confirmLabel="Check-out"
          cancelLabel="Voltar"
          destructive={false}
          onConfirm={handleConfirmBulkFinalize}
          onCancel={() => setBulkConfirmVisible(false)}
        />

        <PaymentMethodSheet
          visible={paymentSheetTicket != null}
          plate={paymentSheetTicket?.plate ?? null}
          onSelect={handleSelectPaymentMethod}
          onSkip={handleSkipPaymentMethod}
          onClose={() => setPaymentSheetTicket(null)}
        />

        <VehicleHistorySheet
          visible={historyTicket != null}
          ticket={historyTicket}
          onClose={() => setHistoryTicket(null)}
          onReserve={handleReserveFromHistory}
        />
      </SafeAreaView>
      </PageBackground>
    );
  }

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <FlatList
        data={filteredTickets}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, selectionMode && styles.listContentWithBar]}
        ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
        renderItem={({ item }) => (
          <DashboardVehicleCard
            ticket={item}
            finalizing={finalizingIds.includes(item.id)}
            canceling={cancelingEntryId === item.id}
            onFinalize={() => handleFinalize(item)}
            onReprint={() => handleReprint(item)}
            onCancelEntry={() => handleCancelEntry(item)}
            selectable={selectionMode}
            selected={selectedTicketIds.includes(item.id)}
            onToggleSelect={() => handleToggleSelect(item.id)}
            onOpenHistory={() => handleOpenHistory(item)}
            isReturning={returningPlates.has(normalizePlate(item.plate))}
          />
        )}
        ListHeaderComponent={
          <View style={styles.headerArea}>
            <View style={styles.mobileTopBar}>
              <View style={styles.mobileBrandRow}>
                <BrandLogo size={36} />
                <View>
                  <Text style={styles.mobileBrand}>{APP_NAME}</Text>
                  <Text style={styles.title}>Painel</Text>
                </View>
              </View>

              <View style={styles.mobileActionsRow}>
                <Pressable hitSlop={8} onPress={handleMobileRefreshPress} disabled={mobileRefreshing} accessibilityLabel="Atualizar">
                  {mobileRefreshing ? (
                    <ActivityIndicator size="small" color={ticketColors.pageTitleMuted} />
                  ) : (
                    <Ionicons name="refresh-outline" size={22} color={ticketColors.pageTitleMuted} />
                  )}
                </Pressable>
                <Pressable hitSlop={8} onPress={handleToggleSelectionMode}>
                  <Ionicons
                    name={selectionMode ? "close-circle-outline" : "checkbox-outline"}
                    size={22}
                    color={selectionMode ? ticketColors.accent : ticketColors.pageTitleMuted}
                  />
                </Pressable>
                <Pressable hitSlop={8} onPress={() => router.push("/(tabs)/reservas")}>
                  <Ionicons name="calendar-outline" size={22} color={ticketColors.pageTitleMuted} />
                </Pressable>
                <NotificationBell size={22} unreadCount={unreadCount} onPress={() => setNotificationsVisible(true)} />
                <Pressable hitSlop={8} onPress={() => router.push("/(tabs)/ajustes")}>
                  <Ionicons name="person-circle-outline" size={24} color={ticketColors.pageTitleMuted} />
                </Pressable>
              </View>
            </View>

            {isOnTrial && (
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

            {reservations.length > 0 && (
              <UpcomingReservationsPanel reservations={reservations} onPrint={handlePrintReservation} />
            )}

            <View style={styles.statsRow}>
              <DashboardStatCard
                icon="car-outline"
                label="No pátio agora"
                value={String(tickets.length)}
                caption={occupancyCaption}
                tone="blue"
                style={styles.statCardHalf}
              />
              <DashboardStatCard
                icon="wallet-outline"
                label="Faturamento hoje"
                value={CURRENCY_FORMATTER.format(todayRevenue)}
                caption={`${todayExitsCount} saída${todayExitsCount === 1 ? "" : "s"} hoje`}
                tone="violet"
                style={styles.statCardHalf}
                trend={revenueTrend}
              />
            </View>

            <View style={styles.searchWrapper}>
              <Ionicons name="search-outline" size={20} color={ticketColors.textFaint} />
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
                  <Ionicons name="close-circle" size={18} color={ticketColors.textFaint} />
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
            <VehiclesEmptyState
              variant={tickets.length === 0 ? "no-vehicles" : "no-results"}
              style={styles.emptyStateWrap}
            />
          ) : null
        }
      />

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

      <ConfirmDialog
        visible={bulkConfirmVisible}
        title="Check-out em lote (dinheiro)"
        message={`Dar saída em ${selectedTicketIds.length} veículo${selectedTicketIds.length === 1 ? "" : "s"} selecionado${selectedTicketIds.length === 1 ? "" : "s"}, considerando pagamento em dinheiro? Saídas pagas em Pix/cartão devem ser finalizadas individualmente na maquininha.`}
        confirmLabel="Check-out"
        cancelLabel="Voltar"
        destructive={false}
        onConfirm={handleConfirmBulkFinalize}
        onCancel={() => setBulkConfirmVisible(false)}
      />

      <PaymentMethodSheet
        visible={paymentSheetTicket != null}
        plate={paymentSheetTicket?.plate ?? null}
        onSelect={handleSelectPaymentMethod}
        onSkip={handleSkipPaymentMethod}
        onClose={() => setPaymentSheetTicket(null)}
      />

      <VehicleHistorySheet
        visible={historyTicket != null}
        ticket={historyTicket}
        onClose={() => setHistoryTicket(null)}
        onReserve={handleReserveFromHistory}
      />

      {selectionMode && (
        <SafeAreaView edges={["bottom"]} style={styles.selectionBarWrapper}>
          <View style={styles.selectionBar}>
            <View style={styles.selectionBarTextGroup}>
              <Text style={styles.selectionBarCount}>
                {selectedTicketIds.length} selecionado{selectedTicketIds.length === 1 ? "" : "s"}
              </Text>
              <Pressable onPress={handleToggleSelectAll} hitSlop={6}>
                <Text style={styles.selectionBarLink}>
                  {selectedTicketIds.length === filteredTickets.length ? "Limpar seleção" : "Selecionar todos"}
                </Text>
              </Pressable>
            </View>
            <Pressable
              onPress={handleBulkFinalizeRequest}
              disabled={bulkFinalizing || selectedTicketIds.length === 0}
              style={({ pressed }) => [
                styles.selectionBarButton,
                (pressed || selectedTicketIds.length === 0) && styles.buttonPressed,
              ]}
            >
              {bulkFinalizing ? (
                <ActivityIndicator color={ticketColors.accentText} />
              ) : (
                <>
                  <Ionicons name="exit-outline" size={16} color={ticketColors.accentText} />
                  <Text style={styles.selectionBarButtonLabel}>Check-out em lote</Text>
                </>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      )}
    </SafeAreaView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  wideContent: {
    padding: 28,
    gap: 22,
    flexGrow: 1,
    width: "100%",
    maxWidth: DASHBOARD_MAX_WIDTH,
    alignSelf: "center",
  },
  pageHead: {
    gap: 3,
  },
  pageTitle: {
    fontSize: 23,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.pageTitle,
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 14,
    fontFamily: bodyFont("medium"),
    color: ticketColors.pageTitleMuted,
  },
  kpisRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 18,
  },
  splitRow: {
    flexDirection: "row",
    gap: 22,
    alignItems: "flex-start",
  },
  splitRowStacked: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  insightCell: {
    flex: 1,
    minWidth: 0,
  },
  pairPanel: {
    flex: 1,
  },
  vehiclesSection: {
    gap: 16,
    backgroundColor: ticketColors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 20,
    ...cardShadow,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: titleFont("bold"),
    color: ticketColors.pageTitle,
  },
  sectionSubtitle: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.pageTitleMuted,
    marginTop: 2,
  },
  selectToggleButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: ticketColors.line,
  },
  selectToggleLabel: {
    fontSize: 12.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textMuted,
  },
  selectToggleLabelActive: {
    color: ticketColors.accent,
  },
  bulkToolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: ticketColors.accentMuted,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  bulkToolbarTextGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  bulkToolbarCount: {
    fontSize: 13.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  bulkToolbarLink: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.accent,
  },
  bulkToolbarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ticketColors.accent,
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    height: 40,
  },
  bulkToolbarButtonLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  vehicleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  vehicleGridItem: {
    flexGrow: 1,
    flexBasis: 240,
    maxWidth: 320,
  },
  // --- mobile ---
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  listContentWithBar: {
    paddingBottom: 96,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  headerArea: {
    gap: 16,
    marginBottom: 16,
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
    fontFamily: monoFont("semibold"),
    color: ticketColors.accent,
  },
  title: {
    fontSize: 22,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.pageTitle,
    marginTop: 2,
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
    backgroundColor: ticketColors.card,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...cardShadow,
  },
  trialTextGroup: {
    flex: 1,
    gap: 2,
  },
  trialTitle: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  trialSubtitle: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
  },
  trialButton: {
    backgroundColor: ticketColors.accent,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  trialButtonLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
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
    backgroundColor: ticketColors.card,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    height: 52,
    borderWidth: 1,
    borderColor: ticketColors.line,
  },
  searchInput: {
    flex: 1,
    fontFamily: bodyFont("regular"),
    color: ticketColors.textPrimary,
    fontSize: 15,
  },
  activeCountBadge: {
    borderRadius: radius.full,
    backgroundColor: ticketColors.grayBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activeCountText: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    letterSpacing: 0.5,
    color: ticketColors.textMuted,
  },
  emptyStateWrap: {
    marginTop: 24,
  },
  selectionBarWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: ticketColors.card,
    borderTopWidth: 1,
    borderTopColor: ticketColors.line,
  },
  selectionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  selectionBarTextGroup: {
    gap: 2,
  },
  selectionBarCount: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  selectionBarLink: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.accent,
  },
  selectionBarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ticketColors.accent,
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    height: 44,
  },
  selectionBarButtonLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
});
