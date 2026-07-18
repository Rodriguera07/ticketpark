import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Reservation } from "@/domain/entities/Reservation";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { formatPlate, formatReservationDateLabel, vehicleTypeLabel } from "@/shared/utils/formatters";

interface UpcomingReservationsPanelProps {
  reservations: Reservation[];
  onPrint: (reservation: Reservation) => void;
  style?: ViewStyle;
}

const VISIBLE_LIMIT = 4;

// Lembrete de reservas agendadas no Painel — mesmo visual do
// RecentExitsPanel (cartão cream, link pra tela completa), só que olhando
// pra frente (próximas chegadas) em vez de olhando pra trás (saídas de hoje).
// Sem largura fixa própria (ao contrário do RecentExitsPanel): usado tanto
// na coluna lateral da web larga (320px) quanto em largura total no
// cabeçalho da web estreita/mobile, então quem chama decide a largura.
export function UpcomingReservationsPanel({ reservations, onPrint, style }: UpcomingReservationsPanelProps) {
  const visible = reservations.slice(0, VISIBLE_LIMIT);
  const remaining = reservations.length - visible.length;

  return (
    <View style={[styles.panel, style]}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Reservas agendadas</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>{reservations.length}</Text>
        </View>
      </View>

      <View style={styles.list}>
        {visible.map((reservation) => (
          <View key={reservation.id} style={styles.row}>
            <View style={styles.dateBadge}>
              <Text style={styles.dateBadgeText}>{formatReservationDateLabel(reservation.scheduledDate)}</Text>
            </View>

            <View style={styles.rowTop}>
              <MaterialCommunityIcons
                name={reservation.vehicleType === "car" ? "car" : "motorbike"}
                size={16}
                color={ticketColors.textMuted}
              />
              <Text style={styles.plate}>{formatPlate(reservation.plate)}</Text>
            </View>

            <View style={styles.rowBottom}>
              <Text style={styles.model} numberOfLines={1}>
                {reservation.vehicleModel ? `${reservation.vehicleModel} · ` : ""}
                {vehicleTypeLabel(reservation.vehicleType)}
              </Text>
              <Pressable onPress={() => onPrint(reservation)} hitSlop={8}>
                <Ionicons name="print-outline" size={16} color={ticketColors.textMuted} />
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      <Pressable style={styles.link} onPress={() => router.push("/(tabs)/reservas")}>
        <Text style={styles.linkText}>{remaining > 0 ? `Ver todas (+${remaining})` : "Ver todas as reservas"}</Text>
        <Ionicons name="arrow-forward" size={14} color="#F5F5F0" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: "100%",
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
  countBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(244, 239, 226, 0.3)",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "rgba(244, 239, 226, 0.8)",
  },
  list: {
    gap: 10,
  },
  row: {
    backgroundColor: ticketColors.card,
    borderRadius: 16,
    padding: 12,
    gap: 6,
  },
  dateBadge: {
    alignSelf: "flex-start",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  dateBadgeText: {
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: ticketColors.textMuted,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  plate: {
    fontSize: 15,
    fontWeight: "800",
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  rowBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  model: {
    flex: 1,
    fontSize: 12,
    color: ticketColors.textMuted,
  },
  link: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(244, 239, 226, 0.2)",
  },
  linkText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#F5F5F0",
  },
});
