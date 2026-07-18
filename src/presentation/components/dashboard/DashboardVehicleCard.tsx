import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Ticket } from "@/domain/entities/Ticket";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { formatElapsed, formatPlate, formatTime } from "@/shared/utils/formatters";

interface DashboardVehicleCardProps {
  ticket: Ticket;
  onFinalize: () => void;
  onReprint: () => void;
  onCancelEntry: () => void;
  finalizing?: boolean;
  canceling?: boolean;
}

export function DashboardVehicleCard({
  ticket,
  onFinalize,
  onReprint,
  onCancelEntry,
  finalizing = false,
  canceling = false,
}: DashboardVehicleCardProps) {
  const isCar = ticket.vehicleType === "car";

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.spotGroup}>
          <Text style={styles.eyebrow}>VAGA</Text>
          <View style={styles.spotBadge}>
            <Text style={styles.spotText}>{ticket.spot ?? "—"}</Text>
          </View>
        </View>
        <Text style={styles.ticketNumber}>Nº {ticket.id.padStart(4, "0")}</Text>
      </View>

      <View style={styles.vehicleRow}>
        <View style={styles.vehicleIcon}>
          <MaterialCommunityIcons name={isCar ? "car" : "motorbike"} size={22} color={ticketColors.textPrimary} />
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
          <Ionicons name="print-outline" size={16} color={ticketColors.textPrimary} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: ticketColors.card,
    borderRadius: 20,
    padding: 18,
    gap: 14,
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
    fontWeight: "700",
    letterSpacing: 1,
    color: ticketColors.textMuted,
  },
  spotBadge: {
    backgroundColor: ticketColors.cardAlt,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  spotText: {
    fontSize: 12,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  ticketNumber: {
    fontSize: 12,
    fontWeight: "600",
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
    backgroundColor: ticketColors.cardAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  plateInfo: {
    gap: 2,
  },
  plate: {
    fontSize: 20,
    fontWeight: "800",
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  model: {
    fontSize: 13,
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
    fontWeight: "500",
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
    borderRadius: 12,
    backgroundColor: ticketColors.accent,
  },
  primaryButtonLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.accentText,
  },
  secondaryButtonCompact: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  cancelButtonCompact: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "rgba(198, 67, 46, 0.1)",
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
