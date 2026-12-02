import { StyleSheet, Text, View } from "react-native";
import { ticketColors, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDurationMinutes } from "@/shared/utils/formatters";

interface TodaySummaryCardProps {
  entriesCount: number;
  exitsCount: number;
  averageTicket: number | null;
  averageStayMinutes: number | null;
  activeReservationsCount: number;
}

export function TodaySummaryCard({
  entriesCount,
  exitsCount,
  averageTicket,
  averageStayMinutes,
  activeReservationsCount,
}: TodaySummaryCardProps) {
  const items: { key: string; value: string }[] = [
    { key: "Entradas", value: String(entriesCount) },
    { key: "Saídas", value: String(exitsCount) },
    { key: "Ticket médio", value: averageTicket != null ? CURRENCY_FORMATTER.format(averageTicket) : "—" },
    { key: "Permanência média", value: averageStayMinutes != null ? formatDurationMinutes(averageStayMinutes) : "—" },
    { key: "Reservas ativas", value: String(activeReservationsCount) },
  ];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Resumo de hoje</Text>
      {items.map((item, index) => (
        <View key={item.key} style={[styles.item, index === items.length - 1 && styles.itemLast]}>
          <Text style={styles.itemKey}>{item.key}</Text>
          <Text style={styles.itemValue}>{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 320,
    backgroundColor: ticketColors.navy,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 24,
  },
  title: {
    fontSize: 15,
    fontFamily: titleFont("bold"),
    color: "#FFFFFF",
    marginBottom: 20,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  itemLast: {
    borderBottomWidth: 0,
  },
  itemKey: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: "rgba(255,255,255,0.55)",
  },
  itemValue: {
    fontSize: 17,
    fontFamily: titleFont("extrabold"),
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
});
