import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Ticket } from "@/domain/entities/Ticket";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { formatElapsed, formatPlate, formatTime } from "@/shared/utils/formatters";

interface DashboardVehicleCardProps {
  ticket: Ticket;
  onFinalize: () => void;
  onReprint: () => void;
  finalizing?: boolean;
  // Card compacto (sem rótulo no botão de reimpressão) — usado nos layouts
  // estreitos (app nativo e web abaixo do breakpoint) para ficar idêntico em
  // ambos; a web larga, com mais espaço sobrando, mostra o rótulo completo.
  compact?: boolean;
}

export function DashboardVehicleCard({
  ticket,
  onFinalize,
  onReprint,
  finalizing = false,
  compact = false,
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
          disabled={finalizing}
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
          disabled={finalizing}
          style={({ pressed }) => [
            compact ? styles.secondaryButtonCompact : styles.secondaryButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Ionicons name="print-outline" size={16} color={ticketColors.textPrimary} />
          {!compact && <Text style={styles.secondaryButtonLabel}>Reimprimir</Text>}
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
  secondaryButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 12,
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  secondaryButtonLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.textPrimary,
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
  buttonPressed: {
    opacity: 0.85,
  },
});
