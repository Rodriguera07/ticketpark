import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Ticket } from "@/domain/entities/Ticket";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDurationMinutes, formatPlate, formatTime } from "@/shared/utils/formatters";

interface RecentExitsPanelProps {
  tickets: Ticket[];
}

const PAID_GREEN = "#2E8B57";

function stayMinutes(ticket: Ticket): number {
  if (!ticket.exitTime) return 0;
  return Math.max(0, Math.round((new Date(ticket.exitTime).getTime() - new Date(ticket.entryTime).getTime()) / 60000));
}

// Painel fixo ao lado da grade de veículos, só na web larga — mostra as
// últimas saídas de hoje (já pagas, por isso o selo) com atalho pro
// histórico completo. Usa a paleta ticketColors (mesma do restante do
// painel), não o tema escuro genérico usado em HistoricoScreen.
export function RecentExitsPanel({ tickets }: RecentExitsPanelProps) {
  return (
    <View style={styles.panel}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Saídas recentes</Text>
        <View style={styles.todayBadge}>
          <Text style={styles.todayBadgeText}>HOJE</Text>
        </View>
      </View>

      {tickets.length === 0 ? (
        <Text style={styles.emptyText}>Nenhuma saída registrada hoje ainda.</Text>
      ) : (
        <View style={styles.list}>
          {tickets.map((ticket) => (
            <View key={ticket.id} style={styles.row}>
              <View style={styles.stamp}>
                <Text style={styles.stampText}>PAGO</Text>
              </View>

              <View style={styles.rowTop}>
                <Text style={styles.plate}>{formatPlate(ticket.plate)}</Text>
                {ticket.vehicleModel && <Text style={styles.model}>{ticket.vehicleModel}</Text>}
              </View>

              <View style={styles.rowBottom}>
                <Text style={styles.exitInfo}>
                  Saída {ticket.exitTime ? formatTime(ticket.exitTime) : "—"} · {formatDurationMinutes(stayMinutes(ticket))}
                </Text>
                <Text style={styles.amount}>{CURRENCY_FORMATTER.format(ticket.amount ?? 0)}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      <Pressable style={styles.historyLink} onPress={() => router.push("/(tabs)/historico")}>
        <Text style={styles.historyLinkText}>Ver histórico completo</Text>
        <Ionicons name="arrow-forward" size={14} color="#F5F5F0" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: 320,
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: "#F5F5F0",
  },
  todayBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(244, 239, 226, 0.3)",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  todayBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    color: "rgba(244, 239, 226, 0.8)",
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.5)",
  },
  list: {
    gap: 12,
  },
  row: {
    backgroundColor: ticketColors.card,
    borderRadius: 16,
    padding: 14,
    gap: 8,
    overflow: "hidden",
  },
  stamp: {
    position: "absolute",
    top: 10,
    right: -22,
    width: 100,
    paddingVertical: 3,
    alignItems: "center",
    backgroundColor: "rgba(46, 139, 87, 0.12)",
    borderWidth: 1,
    borderColor: PAID_GREEN,
    borderRadius: 4,
    transform: [{ rotate: "28deg" }],
  },
  stampText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    color: PAID_GREEN,
  },
  rowTop: {
    gap: 2,
    paddingRight: 60,
  },
  plate: {
    fontSize: 16,
    fontWeight: "800",
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  model: {
    fontSize: 12,
    color: ticketColors.textMuted,
  },
  rowBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 6,
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: ticketColors.inputBorder,
  },
  exitInfo: {
    fontSize: 12,
    fontWeight: "500",
    color: ticketColors.textMuted,
  },
  amount: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  historyLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(244, 239, 226, 0.2)",
  },
  historyLinkText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#F5F5F0",
  },
});
