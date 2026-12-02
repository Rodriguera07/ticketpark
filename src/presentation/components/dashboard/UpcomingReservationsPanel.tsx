import { Pressable, PressableStateCallbackType, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Reservation } from "@/domain/entities/Reservation";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";
import { formatPlate, formatReservationDateLabel, vehicleTypeLabel } from "@/shared/utils/formatters";

interface UpcomingReservationsPanelProps {
  reservations: Reservation[];
  onPrint: (reservation: Reservation) => void;
  style?: ViewStyle;
}

const VISIBLE_LIMIT = 4;

// Urgência visual por rótulo de data: "HOJE" ganha destaque cheio (chegada
// iminente), "AMANHÃ" um tom mais suave, datas futuras ficam neutras — assim
// dá pra escanear o que precisa de atenção sem ler cada linha.
function dateBadgeTone(label: string): "today" | "soon" | "later" {
  if (label === "HOJE") return "today";
  if (label === "AMANHÃ") return "soon";
  return "later";
}

function ReservationRow({
  reservation,
  position,
  onPress,
  onPrint,
}: {
  reservation: Reservation;
  position: number;
  onPress: () => void;
  onPrint: () => void;
}) {
  const dateLabel = formatReservationDateLabel(reservation.scheduledDate);
  const tone = dateBadgeTone(dateLabel);
  const isMoto = reservation.vehicleType !== "car";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed, hovered }: PressableStateCallbackType & { hovered?: boolean }) => [
        styles.row,
        (hovered || pressed) && styles.rowActive,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={styles.rowHeader}>
        <View style={styles.rowHeaderLeft}>
          <View style={styles.positionBadge}>
            <Text style={styles.positionBadgeText}>{position}°</Text>
          </View>
          <View style={[styles.dateBadge, tone === "today" && styles.dateBadgeToday, tone === "soon" && styles.dateBadgeSoon]}>
            {tone === "today" && <View style={styles.dateBadgeDot} />}
            <Text
              style={[
                styles.dateBadgeText,
                tone === "today" && styles.dateBadgeTextToday,
                tone === "soon" && styles.dateBadgeTextSoon,
              ]}
            >
              {dateLabel}
            </Text>
          </View>
        </View>

        <Pressable onPress={onPrint} hitSlop={8} style={styles.printButton}>
          <Ionicons name="print-outline" size={15} color={ticketColors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.rowBody}>
        <View style={[styles.vehicleIcon, isMoto && styles.vehicleIconMoto]}>
          <MaterialCommunityIcons
            name={isMoto ? "motorbike" : "car"}
            size={16}
            color={isMoto ? ticketColors.violet : ticketColors.accent}
          />
        </View>
        <View style={styles.rowInfo}>
          <Text style={styles.plate}>{formatPlate(reservation.plate)}</Text>
          <Text style={styles.model} numberOfLines={1}>
            {reservation.vehicleModel ? `${reservation.vehicleModel} · ` : ""}
            {vehicleTypeLabel(reservation.vehicleType)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

// Lembrete de reservas agendadas no Painel — mesmo visual do
// RecentExitsPanel (card branco, link pra tela completa), só que olhando
// pra frente (próximas chegadas) em vez de olhando pra trás (saídas de hoje).
// Sem largura fixa própria (ao contrário do RecentExitsPanel): usado tanto
// na coluna lateral da web larga (320px) quanto em largura total no
// cabeçalho da web estreita/mobile, então quem chama decide a largura.
export function UpcomingReservationsPanel({ reservations, onPrint, style }: UpcomingReservationsPanelProps) {
  const visible = reservations.slice(0, VISIBLE_LIMIT);
  const remaining = reservations.length - visible.length;
  const hasToday = reservations.some((reservation) => formatReservationDateLabel(reservation.scheduledDate) === "HOJE");
  const goToReservas = () => router.push("/(tabs)/reservas");

  return (
    <View style={[styles.panel, style]}>
      <View style={styles.headerRow}>
        <View style={styles.headerTitleGroup}>
          <View style={styles.headerIcon}>
            <Ionicons name="calendar-outline" size={14} color={ticketColors.accent} />
          </View>
          <Text style={styles.title}>Reservas agendadas</Text>
        </View>
        <View style={[styles.countBadge, hasToday && styles.countBadgeToday]}>
          <Text style={[styles.countBadgeText, hasToday && styles.countBadgeTextToday]}>{reservations.length}</Text>
        </View>
      </View>

      {visible.length === 0 ? (
        <Pressable onPress={goToReservas} style={({ pressed }) => [styles.emptyState, pressed && styles.rowPressed]}>
          <Ionicons name="calendar-clear-outline" size={22} color={ticketColors.textFaint} />
          <Text style={styles.emptyText}>Nenhuma reserva agendada</Text>
          <Text style={styles.emptyHint}>Toque para agendar a chegada de um veículo</Text>
        </Pressable>
      ) : (
        <View style={styles.list}>
          {visible.map((reservation, index) => (
            <ReservationRow
              key={reservation.id}
              reservation={reservation}
              position={index + 1}
              onPress={goToReservas}
              onPrint={() => onPrint(reservation)}
            />
          ))}
        </View>
      )}

      {visible.length > 0 && (
        <Pressable style={({ pressed }) => [styles.link, pressed && styles.rowPressed]} onPress={goToReservas}>
          <Text style={styles.linkText}>{remaining > 0 ? `Ver todas (+${remaining})` : "Ver todas as reservas"}</Text>
          <Ionicons name="arrow-forward" size={14} color={ticketColors.textMuted} />
        </Pressable>
      )}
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
  headerTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerIcon: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.accentMuted,
  },
  title: {
    fontSize: 15,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  countBadge: {
    borderRadius: radius.full,
    backgroundColor: ticketColors.grayBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countBadgeToday: {
    backgroundColor: ticketColors.accent,
  },
  countBadgeText: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textMuted,
  },
  countBadgeTextToday: {
    color: ticketColors.accentText,
  },
  list: {
    gap: 10,
  },
  row: {
    backgroundColor: ticketColors.cardAlt,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: "transparent",
  },
  rowActive: {
    borderColor: ticketColors.inputBorder,
  },
  rowPressed: {
    opacity: 0.85,
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  positionBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.card,
  },
  positionBadgeText: {
    fontSize: 9,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textMuted,
  },
  dateBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  dateBadgeToday: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
  dateBadgeSoon: {
    backgroundColor: ticketColors.amberBg,
    borderColor: ticketColors.amberBg,
  },
  dateBadgeDot: {
    width: 5,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: ticketColors.accentText,
  },
  dateBadgeText: {
    fontSize: 9.5,
    fontFamily: monoFont("semibold"),
    letterSpacing: 0.5,
    color: ticketColors.textMuted,
  },
  dateBadgeTextToday: {
    color: ticketColors.accentText,
  },
  dateBadgeTextSoon: {
    color: ticketColors.amberStrong,
  },
  printButton: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  vehicleIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.accentMuted,
  },
  vehicleIconMoto: {
    backgroundColor: ticketColors.violetBg,
  },
  rowInfo: {
    flex: 1,
    gap: 1,
  },
  plate: {
    fontSize: 15,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  model: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 24,
    borderRadius: radius.md,
    backgroundColor: ticketColors.cardAlt,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    borderStyle: "dashed",
  },
  emptyText: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textMuted,
    marginTop: 4,
  },
  emptyHint: {
    fontSize: 11.5,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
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
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
});
