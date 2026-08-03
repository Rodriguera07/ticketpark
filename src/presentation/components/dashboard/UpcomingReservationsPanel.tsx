import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Reservation } from "@/domain/entities/Reservation";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";
import { formatPlate, formatReservationDateLabel, vehicleTypeLabel } from "@/shared/utils/formatters";

interface UpcomingReservationsPanelProps {
  reservations: Reservation[];
  onPrint: (reservation: Reservation) => void;
  style?: ViewStyle;
}

const VISIBLE_LIMIT = 4;

// Lembrete de reservas agendadas no Painel — mesmo visual do
// RecentExitsPanel (card branco, link pra tela completa), só que olhando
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
        <Ionicons name="arrow-forward" size={14} color={ticketColors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: "100%",
    backgroundColor: ticketColors.card,
    borderRadius: radius.lg,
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
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  countBadge: {
    borderRadius: radius.full,
    backgroundColor: ticketColors.grayBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countBadgeText: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textMuted,
  },
  list: {
    gap: 10,
  },
  row: {
    backgroundColor: ticketColors.cardAlt,
    borderRadius: radius.md,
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
    fontFamily: fontFamily("extrabold"),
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
    fontFamily: fontFamily("extrabold"),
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
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
  },
  link: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: ticketColors.line,
  },
  linkText: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
});
