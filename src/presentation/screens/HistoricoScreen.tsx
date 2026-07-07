import { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ticket } from "@/domain/entities/Ticket";
import { colors } from "@/presentation/theme/colors";
import { spacing } from "@/presentation/theme/spacing";
import { typography } from "@/presentation/theme/typography";
import { AppCard } from "@/presentation/components/AppCard";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDateTime, formatPlate } from "@/shared/utils/formatters";

export function HistoricoScreen() {
  const { getTicketHistory } = useTickets();
  const [history, setHistory] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      setHistory(await getTicketHistory());
    } finally {
      setLoading(false);
    }
  }, [getTicketHistory]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        ListHeaderComponent={
          <View style={styles.headerArea}>
            <Text style={typography.displayLarge}>Histórico</Text>
            <Text style={typography.body}>Veículos que já saíram do pátio</Text>
          </View>
        }
        renderItem={({ item }) => (
          <AppCard style={styles.card}>
            <View style={styles.topRow}>
              <View style={styles.vehicleIcon}>
                <MaterialCommunityIcons
                  name={item.vehicleType === "car" ? "car" : "motorbike"}
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View style={styles.plateInfo}>
                <Text style={styles.plate}>{formatPlate(item.plate)}</Text>
                {item.vehicleModel && <Text style={typography.caption}>{item.vehicleModel}</Text>}
              </View>
              <Text style={styles.amount}>{CURRENCY_FORMATTER.format(item.amount ?? 0)}</Text>
            </View>

            <View style={styles.timesRow}>
              <View style={styles.timeItem}>
                <Ionicons name="log-in-outline" size={14} color={colors.textSecondary} />
                <Text style={typography.caption}>Entrada: {formatDateTime(item.entryTime)}</Text>
              </View>
              <View style={styles.timeItem}>
                <Ionicons name="log-out-outline" size={14} color={colors.textSecondary} />
                <Text style={typography.caption}>
                  Saída: {item.exitTime ? formatDateTime(item.exitTime) : "—"}
                </Text>
              </View>
            </View>
          </AppCard>
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyState}>
              <Ionicons name="time-outline" size={32} color={colors.textDisabled} />
              <Text style={typography.body}>Nenhum veículo saiu do pátio ainda</Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.md,
    flexGrow: 1,
  },
  headerArea: {
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  card: {
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  vehicleIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  plateInfo: {
    flex: 1,
    gap: 2,
  },
  plate: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: 0.5,
  },
  amount: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.primary,
  },
  timesRow: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  timeItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingTop: spacing.xxl,
  },
});
