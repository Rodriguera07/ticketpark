import { useCallback, useEffect, useMemo, useState } from "react";
import { ScreenHeader } from "@/presentation/components/ScreenHeader";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, ViewStyle } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ticket, VehicleType } from "@/domain/entities/Ticket";
import { ticketColors, cardShadow } from "@/presentation/theme/ticketPalette";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useResponsiveLayout } from "@/presentation/contexts/ResponsiveLayoutContext";
import { PAYMENT_METHOD_LABEL } from "@/shared/constants/paymentMethods";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { endOfDay, formatDateTimeShort, formatDurationBadge, formatPlate, startOfDay } from "@/shared/utils/formatters";
import { showAlert } from "@/shared/utils/alert";
import { FONT_WEIGHTS } from "@/presentation/theme/fonts";

type PeriodFilter = "today" | "7d" | "30d" | "all";
type VehicleFilter = "all" | VehicleType;
type SortKey = "date" | "amount";

const LONG_STAY_THRESHOLD_MINUTES = 24 * 60;

const PERIOD_FILTERS: { key: PeriodFilter; label: string }[] = [
  { key: "today", label: "Hoje" },
  { key: "7d", label: "7 dias" },
  { key: "30d", label: "30 dias" },
  { key: "all", label: "Tudo" },
];

const VEHICLE_FILTERS: { key: VehicleFilter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "car", label: "Carros" },
  { key: "motorcycle", label: "Motos" },
];

function stayMinutes(ticket: Ticket): number {
  if (!ticket.exitTime) return 0;
  return Math.max(0, Math.round((new Date(ticket.exitTime).getTime() - new Date(ticket.entryTime).getTime()) / 60000));
}

function groupLabel(date: Date, short: boolean): string {
  const today = startOfDay(new Date());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const target = startOfDay(date);

  if (target.getTime() === today.getTime()) return "HOJE";
  if (target.getTime() === yesterday.getTime()) return "ONTEM";
  return date
    .toLocaleDateString("pt-BR", {
      weekday: short ? "short" : "long",
      day: "2-digit",
      month: short ? "short" : "long",
    })
    .toUpperCase();
}

interface StatCell {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  highlight?: boolean;
}

function HistoryStatBar({ cells, compact }: { cells: StatCell[]; compact?: boolean }) {
  return (
    <View style={statBarStyles.bar}>
      {cells.map((cell, index) => (
        <View
          key={cell.label}
          style={[statBarStyles.cell, compact && statBarStyles.cellCompact, index > 0 && statBarStyles.cellDivider]}
        >
          <View style={statBarStyles.cellLabelRow}>
            {!compact && (
              <Ionicons
                name={cell.icon}
                size={12}
                color={cell.highlight ? ticketColors.accent : ticketColors.textFaint}
              />
            )}
            <Text style={statBarStyles.cellLabel}>{cell.label}</Text>
          </View>
          <Text
            style={[
              statBarStyles.cellValue,
              compact && statBarStyles.cellValueCompact,
              cell.highlight && statBarStyles.cellValueHighlight,
            ]}
            numberOfLines={1}
          >
            {/* Espaço fixo entre "R$" e o número — sem ele o texto quebra no
            meio do valor em telas estreitas (ex.: "R$ 220,0" / "0"). */}
            {cell.value.replace(" ", " ")}
          </Text>
        </View>
      ))}
    </View>
  );
}

function FilterChip({
  label,
  active,
  onPress,
  style,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  style?: ViewStyle;
}) {
  return (
    <Pressable onPress={onPress} style={[chipStyles.chip, active && chipStyles.chipActive, style]}>
      <Text style={[chipStyles.chipLabel, active && chipStyles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function WideHistoryRow({ ticket, isLast }: { ticket: Ticket; isLast: boolean }) {
  const minutes = stayMinutes(ticket);
  const isLongStay = minutes >= LONG_STAY_THRESHOLD_MINUTES;

  return (
    <View style={[wideRowStyles.row, !isLast && wideRowStyles.rowBorder]}>
      <View style={wideRowStyles.vehicleCell}>
        <View style={wideRowStyles.vehicleIcon}>
          <MaterialCommunityIcons
            name={ticket.vehicleType === "car" ? "car" : "motorbike"}
            size={18}
            color={ticketColors.accent}
          />
        </View>
        <View>
          <Text style={wideRowStyles.plate}>{formatPlate(ticket.plate)}</Text>
          {ticket.vehicleModel && <Text style={wideRowStyles.model}>{ticket.vehicleModel}</Text>}
        </View>
      </View>

      <View style={wideRowStyles.timeCell}>
        <Text style={wideRowStyles.timeText}>
          {formatDateTimeShort(ticket.entryTime)} → {ticket.exitTime ? formatDateTimeShort(ticket.exitTime) : "—"}
        </Text>
        <View style={[wideRowStyles.durationBadge, isLongStay && wideRowStyles.durationBadgeWarning]}>
          <Text style={[wideRowStyles.durationText, isLongStay && wideRowStyles.durationTextWarning]}>
            {formatDurationBadge(minutes)}
          </Text>
        </View>
      </View>

      <View style={wideRowStyles.valueCell}>
        <Text style={wideRowStyles.amount}>{CURRENCY_FORMATTER.format(ticket.amount ?? 0)}</Text>
        {ticket.paymentMethod && (
          <View style={wideRowStyles.paymentRow}>
            <View style={wideRowStyles.paymentDot} />
            <Text style={wideRowStyles.paymentText}>Pago · {PAYMENT_METHOD_LABEL[ticket.paymentMethod]}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function MobileHistoryCard({ ticket }: { ticket: Ticket }) {
  const minutes = stayMinutes(ticket);
  const isLongStay = minutes >= LONG_STAY_THRESHOLD_MINUTES;

  return (
    <View style={mobileCardStyles.card}>
      <View style={mobileCardStyles.topRow}>
        <View style={mobileCardStyles.vehicleGroup}>
          <View style={mobileCardStyles.vehicleIcon}>
            <MaterialCommunityIcons
              name={ticket.vehicleType === "car" ? "car" : "motorbike"}
              size={20}
              color={ticketColors.textPrimary}
            />
          </View>
          <View>
            <Text style={mobileCardStyles.plate}>{formatPlate(ticket.plate)}</Text>
            {ticket.vehicleModel && <Text style={mobileCardStyles.model}>{ticket.vehicleModel}</Text>}
          </View>
        </View>

        <View style={mobileCardStyles.valueGroup}>
          <Text style={mobileCardStyles.amount}>{CURRENCY_FORMATTER.format(ticket.amount ?? 0)}</Text>
          {ticket.paymentMethod && (
            <View style={mobileCardStyles.paymentRow}>
              <View style={mobileCardStyles.paymentDot} />
              <Text style={mobileCardStyles.paymentText}>{PAYMENT_METHOD_LABEL[ticket.paymentMethod]}</Text>
            </View>
          )}
        </View>
      </View>

      <View style={mobileCardStyles.divider} />

      <View style={mobileCardStyles.bottomRow}>
        <Text style={mobileCardStyles.timeText}>
          {formatDateTimeShort(ticket.entryTime)} → {ticket.exitTime ? formatDateTimeShort(ticket.exitTime) : "—"}
        </Text>
        <View style={[mobileCardStyles.durationBadge, isLongStay && mobileCardStyles.durationBadgeWarning]}>
          <Text style={[mobileCardStyles.durationText, isLongStay && mobileCardStyles.durationTextWarning]}>
            {formatDurationBadge(minutes)}
          </Text>
        </View>
      </View>

      {isLongStay && (
        <View style={mobileCardStyles.warningBanner}>
          <Ionicons name="time-outline" size={14} color={ticketColors.danger} />
          <Text style={mobileCardStyles.warningText}>Longa permanência · {formatDurationBadge(minutes)} no pátio</Text>
        </View>
      )}
    </View>
  );
}

export function HistoricoScreen() {
  const { getTicketHistory, getPeriodReport, printPeriodReport } = useTickets();
  const { isWideWeb } = useResponsiveLayout();

  const [history, setHistory] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("all");
  const [vehicleFilter, setVehicleFilter] = useState<VehicleFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [exporting, setExporting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      setHistory(await getTicketHistory());
    } catch {
      // Sem internet/servidor: mostra a lista vazia em vez de derrubar a tela.
    } finally {
      setLoading(false);
    }
  }, [getTicketHistory]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const periodStartMs = useMemo(() => {
    const now = Date.now();
    if (periodFilter === "today") return startOfDay(new Date()).getTime();
    if (periodFilter === "7d") return now - 6 * 24 * 60 * 60 * 1000;
    if (periodFilter === "30d") return now - 29 * 24 * 60 * 60 * 1000;
    return null;
  }, [periodFilter]);

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toUpperCase();
    return history.filter((ticket) => {
      if (vehicleFilter !== "all" && ticket.vehicleType !== vehicleFilter) return false;
      if (periodStartMs != null && (!ticket.exitTime || new Date(ticket.exitTime).getTime() < periodStartMs)) return false;
      if (normalizedQuery) {
        const matches =
          ticket.plate.toUpperCase().includes(normalizedQuery) ||
          ticket.vehicleModel?.toUpperCase().includes(normalizedQuery);
        if (!matches) return false;
      }
      return true;
    });
  }, [history, vehicleFilter, periodStartMs, query]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    list.sort((a, b) => {
      const diff =
        sortKey === "amount"
          ? (a.amount ?? 0) - (b.amount ?? 0)
          : new Date(a.exitTime ?? 0).getTime() - new Date(b.exitTime ?? 0).getTime();
      return sortDir === "asc" ? diff : -diff;
    });
    return list;
  }, [filtered, sortKey, sortDir]);

  const groups = useMemo(() => {
    if (sortKey !== "date") {
      return sorted.length > 0
        ? [{ key: "all", label: "", tickets: sorted, total: sorted.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0) }]
        : [];
    }

    const map = new Map<string, Ticket[]>();
    for (const ticket of sorted) {
      if (!ticket.exitTime) continue;
      const key = new Date(ticket.exitTime).toDateString();
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ticket);
    }

    return Array.from(map.values()).map((tickets) => ({
      key: tickets[0].exitTime as string,
      label: groupLabel(new Date(tickets[0].exitTime as string), !isWideWeb),
      tickets,
      total: tickets.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0),
    }));
  }, [sorted, sortKey, isWideWeb]);

  const stats = useMemo(() => {
    const count = filtered.length;
    const revenue = filtered.reduce((sum, ticket) => sum + (ticket.amount ?? 0), 0);
    const average = count > 0 ? revenue / count : 0;
    const totalStay = filtered.reduce((sum, ticket) => sum + stayMinutes(ticket), 0);
    const averageStay = count > 0 ? totalStay / count : 0;
    return { count, revenue, average, averageStay };
  }, [filtered]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const end = endOfDay(new Date());
      const start =
        periodFilter === "today"
          ? startOfDay(new Date())
          : periodFilter === "7d"
          ? startOfDay(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000))
          : periodFilter === "30d"
          ? startOfDay(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000))
          : startOfDay(new Date(0));

      const report = await getPeriodReport(start, end);
      const label = PERIOD_FILTERS.find((filter) => filter.key === periodFilter)?.label ?? "Tudo";
      const result = await printPeriodReport(report, label);
      showAlert("Histórico", result.message);
    } finally {
      setExporting(false);
    }
  };

  const statCells: StatCell[] = [
    { label: "Faturado", value: CURRENCY_FORMATTER.format(stats.revenue), icon: "wallet-outline", highlight: true },
    { label: "Saídas", value: String(stats.count), icon: "exit-outline" },
    { label: isWideWeb ? "Ticket médio" : "Médio", value: CURRENCY_FORMATTER.format(stats.average), icon: "pricetag-outline" },
    ...(isWideWeb
      ? [
          {
            label: "Permanência média",
            value: stats.count > 0 ? formatDurationBadge(stats.averageStay) : "—",
            icon: "time-outline" as const,
          },
        ]
      : []),
  ];

  const searchBar = (
    <View style={[styles.searchWrapper, isWideWeb && styles.searchWrapperWide]}>
      <Ionicons name="search-outline" size={20} color={ticketColors.textMuted} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar por placa ou modelo"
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
  );

  const filterChips = (extraStyle?: ViewStyle) => (
    <View style={[styles.filterChipsOuter, extraStyle]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
        {PERIOD_FILTERS.map((filter) => (
          <FilterChip
            key={filter.key}
            label={filter.label}
            active={periodFilter === filter.key}
            onPress={() => setPeriodFilter(filter.key)}
          />
        ))}
        {VEHICLE_FILTERS.map((filter, index) => (
          <FilterChip
            key={filter.key}
            label={filter.label}
            active={vehicleFilter === filter.key}
            onPress={() => setVehicleFilter(filter.key)}
            style={index === 0 ? styles.filterGroupGap : undefined}
          />
        ))}
      </ScrollView>
      {/* Sinaliza que a lista de chips rola horizontalmente — sem isso o
      corte na borda da tela parece um erro de layout em vez de "tem mais". */}
      {Platform.OS === "web" && <View style={styles.filterChipsFade} pointerEvents="none" />}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={isWideWeb ? ["top"] : []}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          eyebrow="HISTÓRICO"
          title="Veículos que saíram"
          subtitle="Consulte, filtre e exporte as saídas do pátio."
          wide={isWideWeb}
          chips={[
            { icon: "exit-outline", value: String(stats.count), label: stats.count === 1 ? "saída" : "saídas" },
            { icon: "wallet-outline", value: CURRENCY_FORMATTER.format(stats.revenue), label: "faturado" },
          ]}
          action={
            <Pressable onPress={handleExport} disabled={exporting} hitSlop={8} style={styles.exportButton} accessibilityLabel="Exportar histórico">
              <Ionicons name="download-outline" size={20} color="#FFFFFF" />
            </Pressable>
          }
        />

        {isWideWeb ? (
          <>
            <HistoryStatBar cells={statCells} />
            <View style={styles.searchFilterRow}>
              {searchBar}
              {filterChips(styles.filterChipsFlex)}
            </View>
          </>
        ) : (
          <>
            {searchBar}
            {filterChips()}
            <HistoryStatBar cells={statCells} compact />
          </>
        )}

        {isWideWeb && (
          <View style={styles.tableHeaderRow}>
            <Text style={styles.tableHeaderVehicle}>VEÍCULO</Text>
            <Pressable onPress={() => toggleSort("date")} style={styles.tableHeaderSortable}>
              <Text style={[styles.tableHeaderLabel, sortKey === "date" && styles.tableHeaderLabelActive]}>
                Entrada → Saída
              </Text>
              <Ionicons
                name={sortKey === "date" && sortDir === "asc" ? "arrow-up" : "arrow-down"}
                size={12}
                color={sortKey === "date" ? ticketColors.accent : ticketColors.textFaint}
              />
            </Pressable>
            <Pressable onPress={() => toggleSort("amount")} style={styles.tableHeaderSortableRight}>
              <Text style={[styles.tableHeaderLabel, sortKey === "amount" && styles.tableHeaderLabelActive]}>Valor</Text>
              <Ionicons
                name={sortKey === "amount" && sortDir === "asc" ? "arrow-up" : "arrow-down"}
                size={12}
                color={sortKey === "amount" ? ticketColors.accent : ticketColors.textFaint}
              />
            </Pressable>
          </View>
        )}

        {loading && (
          <View style={styles.loadingState}>
            <ActivityIndicator color={ticketColors.accent} />
          </View>
        )}

        {!loading && groups.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="time-outline" size={32} color={ticketColors.pageTitleMuted} />
            <Text style={styles.emptyText}>
              {history.length === 0 ? "Nenhum veículo saiu do pátio ainda" : "Nenhum veículo encontrado"}
            </Text>
          </View>
        )}

        <View style={styles.groupsList}>
          {groups.map((group) => (
            <View key={group.key} style={styles.group}>
              {group.label.length > 0 && (
                <View style={styles.groupHeaderRow}>
                  <Text style={styles.groupHeaderLabel}>
                    {group.label} · {group.tickets.length} SAÍDA{group.tickets.length === 1 ? "" : "S"}
                  </Text>
                  <Text style={styles.groupHeaderTotal}>{CURRENCY_FORMATTER.format(group.total)}</Text>
                </View>
              )}

              {isWideWeb ? (
                <View style={styles.wideGroupCard}>
                  {group.tickets.map((ticket, index) => (
                    <WideHistoryRow key={ticket.id} ticket={ticket} isLast={index === group.tickets.length - 1} />
                  ))}
                </View>
              ) : (
                <View style={styles.mobileGroupList}>
                  {group.tickets.map((ticket) => (
                    <MobileHistoryCard key={ticket.id} ticket={ticket} />
                  ))}
                </View>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  content: {
    padding: 16,
    gap: 16,
    flexGrow: 1,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  title: {
    fontSize: 28,
    fontFamily: FONT_WEIGHTS.extrabold,
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: FONT_WEIGHTS.medium,
    color: ticketColors.pageTitleMuted,
    marginTop: 2,
  },
  exportButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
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
  searchWrapperWide: {
    flexGrow: 0,
    flexShrink: 0,
    width: 320,
  },
  searchInput: {
    flex: 1,
    color: ticketColors.textPrimary,
    fontSize: 15,
  },
  searchFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  filterChipsFlex: {
    flex: 1,
    minWidth: 0,
  },
  filterChipsOuter: {
    position: "relative",
  },
  filterChipsFade: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 28,
    ...({ backgroundImage: `linear-gradient(to right, transparent, ${ticketColors.pageBackground})` } as object),
  },
  filtersRow: {
    flexDirection: "row",
    gap: 8,
    paddingRight: 4,
  },
  filterGroupGap: {
    marginLeft: 8,
  },
  groupsList: {
    gap: 24,
  },
  group: {
    gap: 10,
  },
  groupHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  groupHeaderLabel: {
    fontSize: 11,
    fontFamily: FONT_WEIGHTS.bold,
    letterSpacing: 0.5,
    color: ticketColors.pageTitleMuted,
  },
  groupHeaderTotal: {
    fontSize: 13,
    fontFamily: FONT_WEIGHTS.bold,
    color: ticketColors.pageTitle,
  },
  wideGroupCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ticketColors.line,
    backgroundColor: ticketColors.card,
    paddingHorizontal: 12,
    ...cardShadow,
  },
  mobileGroupList: {
    gap: 12,
  },
  tableHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: ticketColors.line,
  },
  tableHeaderVehicle: {
    flex: 1.3,
    fontSize: 11,
    fontFamily: FONT_WEIGHTS.bold,
    letterSpacing: 1,
    color: ticketColors.pageTitleMuted,
    textTransform: "uppercase",
  },
  tableHeaderSortable: {
    flex: 1.6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tableHeaderSortableRight: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  tableHeaderLabel: {
    fontSize: 12,
    fontFamily: FONT_WEIGHTS.semibold,
    color: ticketColors.pageTitleMuted,
  },
  tableHeaderLabelActive: {
    color: ticketColors.accent,
    fontFamily: FONT_WEIGHTS.extrabold,
  },
  loadingState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 48,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 48,
  },
  emptyText: {
    fontSize: 15,
    color: ticketColors.pageTitleMuted,
  },
});

const statBarStyles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: ticketColors.line,
    backgroundColor: ticketColors.card,
    borderRadius: 16,
    overflow: "hidden",
    ...cardShadow,
  },
  cell: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 16,
    paddingHorizontal: 14,
    gap: 6,
    overflow: "hidden",
  },
  cellCompact: {
    paddingHorizontal: 8,
  },
  cellDivider: {
    borderLeftWidth: 1,
    borderLeftColor: ticketColors.line,
  },
  cellLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  cellLabel: {
    fontSize: 10,
    fontFamily: FONT_WEIGHTS.bold,
    letterSpacing: 1,
    color: ticketColors.textFaint,
    textTransform: "uppercase",
  },
  cellValue: {
    fontSize: 20,
    fontFamily: FONT_WEIGHTS.extrabold,
    color: ticketColors.textPrimary,
  },
  cellValueCompact: {
    fontSize: 17,
  },
  cellValueHighlight: {
    color: ticketColors.accent,
  },
});

const chipStyles = StyleSheet.create({
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  chipActive: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
  chipLabel: {
    fontSize: 13,
    fontFamily: FONT_WEIGHTS.bold,
    color: ticketColors.pageTitleMuted,
  },
  chipLabelActive: {
    color: ticketColors.accentText,
  },
});

const wideRowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 12,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: ticketColors.line,
  },
  vehicleCell: {
    flex: 1.3,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  vehicleIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.accentMuted,
  },
  plate: {
    fontSize: 15,
    fontFamily: FONT_WEIGHTS.extrabold,
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  model: {
    fontSize: 12,
    color: ticketColors.textFaint,
    marginTop: 1,
  },
  timeCell: {
    flex: 1.6,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  timeText: {
    fontSize: 13,
    fontFamily: FONT_WEIGHTS.medium,
    color: ticketColors.textMuted,
  },
  durationBadge: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  durationBadgeWarning: {
    backgroundColor: ticketColors.dangerBg,
    borderColor: ticketColors.danger,
  },
  durationText: {
    fontSize: 11,
    fontFamily: FONT_WEIGHTS.bold,
    color: ticketColors.textPrimary,
  },
  durationTextWarning: {
    color: ticketColors.danger,
  },
  valueCell: {
    flex: 1,
    alignItems: "flex-end",
    gap: 4,
  },
  amount: {
    fontSize: 15,
    fontFamily: FONT_WEIGHTS.extrabold,
    color: ticketColors.textPrimary,
  },
  paymentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  paymentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ticketColors.green,
  },
  paymentText: {
    fontSize: 11,
    fontFamily: FONT_WEIGHTS.semibold,
    color: ticketColors.textMuted,
  },
});

const mobileCardStyles = StyleSheet.create({
  card: {
    backgroundColor: ticketColors.card,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  vehicleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  vehicleIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.cardAlt,
  },
  plate: {
    fontSize: 16,
    fontFamily: FONT_WEIGHTS.extrabold,
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  model: {
    fontSize: 12,
    color: ticketColors.textMuted,
    marginTop: 1,
  },
  valueGroup: {
    alignItems: "flex-end",
    gap: 4,
  },
  amount: {
    fontSize: 16,
    fontFamily: FONT_WEIGHTS.extrabold,
    color: ticketColors.textPrimary,
  },
  paymentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  paymentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ticketColors.green,
  },
  paymentText: {
    fontSize: 12,
    fontFamily: FONT_WEIGHTS.semibold,
    color: ticketColors.textMuted,
  },
  divider: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: ticketColors.inputBorder,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timeText: {
    fontSize: 12,
    fontFamily: FONT_WEIGHTS.semibold,
    color: ticketColors.textMuted,
  },
  durationBadge: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.cardAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  durationBadgeWarning: {
    backgroundColor: ticketColors.dangerBg,
    borderColor: ticketColors.danger,
  },
  durationText: {
    fontSize: 11,
    fontFamily: FONT_WEIGHTS.bold,
    color: ticketColors.textPrimary,
  },
  durationTextWarning: {
    color: ticketColors.danger,
  },
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: ticketColors.dangerBg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  warningText: {
    fontSize: 12,
    fontFamily: FONT_WEIGHTS.bold,
    color: ticketColors.danger,
    flex: 1,
  },
});
