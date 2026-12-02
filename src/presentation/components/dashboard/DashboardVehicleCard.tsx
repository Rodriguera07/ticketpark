import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Ticket } from "@/domain/entities/Ticket";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont } from "@/presentation/theme/fonts";
import { formatElapsed, formatPlate, formatTicketNumber, formatTime } from "@/shared/utils/formatters";
import { Checkbox } from "@/presentation/components/dashboard/Checkbox";

interface DashboardVehicleCardProps {
  ticket: Ticket;
  onFinalize: () => void;
  onReprint: () => void;
  onCancelEntry: () => void;
  finalizing?: boolean;
  canceling?: boolean;
  /** Modo de seleção em lote — quando ativo, mostra checkbox e esconde as ações individuais. */
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}

export function DashboardVehicleCard({
  ticket,
  onFinalize,
  onReprint,
  onCancelEntry,
  finalizing = false,
  canceling = false,
  selectable = false,
  selected = false,
  onToggleSelect,
}: DashboardVehicleCardProps) {
  const isCar = ticket.vehicleType === "car";

  const cardContent = (
    <>
      <View style={styles.topRow}>
        <View style={styles.spotGroup}>
          {selectable && (
            <Checkbox
              checked={selected}
              onPress={() => onToggleSelect?.()}
              accessibilityLabel={`Selecionar ${formatPlate(ticket.plate)}`}
            />
          )}
          <Text style={styles.eyebrow}>VAGA</Text>
          <View style={styles.spotBadge}>
            <Text style={styles.spotText}>{ticket.spot ?? "—"}</Text>
          </View>
        </View>
        <Text style={styles.ticketNumber}>Nº {formatTicketNumber(ticket.id)}</Text>
      </View>

      <View style={styles.vehicleRow}>
        <View style={styles.vehicleIcon}>
          <MaterialCommunityIcons name={isCar ? "car" : "motorbike"} size={22} color={ticketColors.accent} />
        </View>
        <View style={styles.plateInfo}>
          <Text style={styles.plate}>{formatPlate(ticket.plate)}</Text>
          {ticket.vehicleModel && <Text style={styles.model}>{ticket.vehicleModel}</Text>}
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.entryRow}>
        <Ionicons name="time-outline" size={14} color={ticketColors.textMuted} />
        <Text style={styles.entryText}>
          Entrada às {formatTime(ticket.entryTime)} · há {formatElapsed(ticket.entryTime)}
        </Text>
      </View>

      {!selectable && (
        <View style={styles.actionsRow}>
          <Pressable
            onPress={onFinalize}
            disabled={finalizing || canceling}
            style={({ pressed }) => [styles.primaryButton, (pressed || finalizing) && styles.buttonPressed]}
          >
            {finalizing ? (
              <ActivityIndicator color={ticketColors.accentText} />
            ) : (
              <>
                <Ionicons name="exit-outline" size={16} color={ticketColors.accentText} />
                <Text style={styles.primaryButtonLabel}>Dar saída</Text>
              </>
            )}
          </Pressable>
          <Pressable
            onPress={onReprint}
            disabled={finalizing || canceling}
            style={({ pressed }) => [styles.secondaryButtonCompact, pressed && styles.buttonPressed]}
          >
            <Ionicons name="print-outline" size={16} color={ticketColors.accent} />
          </Pressable>
          <Pressable
            onPress={onCancelEntry}
            disabled={finalizing || canceling}
            style={({ pressed }) => [styles.cancelButtonCompact, pressed && styles.buttonPressed]}
          >
            {canceling ? (
              <ActivityIndicator color={ticketColors.danger} />
            ) : (
              <Ionicons name="close-outline" size={18} color={ticketColors.danger} />
            )}
          </Pressable>
        </View>
      )}
    </>
  );

  if (selectable) {
    return (
      <Pressable
        onPress={() => onToggleSelect?.()}
        style={[styles.card, selected && styles.cardSelected]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        role="checkbox"
        aria-checked={selected}
      >
        {cardContent}
      </Pressable>
    );
  }

  return <View style={styles.card}>{cardContent}</View>;
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: ticketColors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 18,
    gap: 14,
    ...cardShadow,
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: ticketColors.accent,
    backgroundColor: ticketColors.accentMuted,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  spotGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  eyebrow: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1,
    color: ticketColors.textMuted,
  },
  spotBadge: {
    backgroundColor: ticketColors.grayBg,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  spotText: {
    fontSize: 12,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textPrimary,
  },
  ticketNumber: {
    fontSize: 12,
    fontFamily: monoFont("regular"),
    color: ticketColors.textFaint,
  },
  vehicleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  vehicleIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: ticketColors.accentMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  plateInfo: {
    gap: 2,
  },
  plate: {
    fontSize: 20,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  model: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  divider: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: ticketColors.inputBorder,
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  entryText: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  primaryButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: ticketColors.accent,
  },
  primaryButtonLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  secondaryButtonCompact: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: ticketColors.accentMuted,
  },
  cancelButtonCompact: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: ticketColors.dangerBg,
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
