import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Ticket } from "@/domain/entities/Ticket";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDurationMinutes, formatPlate, formatTime } from "@/shared/utils/formatters";

interface RecentExitsPanelProps {
  tickets: Ticket[];
  style?: ViewStyle;
}

function stayMinutes(ticket: Ticket): number {
  if (!ticket.exitTime) return 0;
  return Math.max(0, Math.round((new Date(ticket.exitTime).getTime() - new Date(ticket.entryTime).getTime()) / 60000));
}

// Painel fixo ao lado da grade de veículos, só na web larga — mostra as
// últimas saídas de hoje (já pagas, por isso o selo) com atalho pro
// histórico completo.
export function RecentExitsPanel({ tickets, style }: RecentExitsPanelProps) {
  return (
    <View style={[styles.panel, style]}>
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
        <Ionicons name="arrow-forward" size={14} color={ticketColors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: "100%",
    backgroundColor: ticketColors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 20,
    gap: 14,
    ...cardShadow,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 15,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  todayBadge: {
    borderRadius: radius.full,
    backgroundColor: ticketColors.grayBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  todayBadgeText: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    letterSpacing: 0.5,
    color: ticketColors.textMuted,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
  },
  list: {
    gap: 12,
  },
  row: {
    backgroundColor: ticketColors.cardAlt,
    borderRadius: radius.md,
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
    backgroundColor: ticketColors.greenBg,
    borderWidth: 1,
    borderColor: ticketColors.greenStrong,
    borderRadius: 4,
    transform: [{ rotate: "28deg" }],
  },
  stampText: {
    fontSize: 10,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1,
    color: ticketColors.greenStrong,
  },
  rowTop: {
    gap: 2,
    paddingRight: 60,
  },
  plate: {
    fontSize: 16,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  model: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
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
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  amount: {
    fontSize: 14,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  historyLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: ticketColors.line,
  },
  historyLinkText: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
});
