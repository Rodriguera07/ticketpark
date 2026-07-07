import { StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Ticket } from "@/domain/entities/Ticket";
import { colors } from "@/presentation/theme/colors";
import { radius, spacing } from "@/presentation/theme/spacing";
import { typography } from "@/presentation/theme/typography";
import { AppCard } from "@/presentation/components/AppCard";
import { AppButton } from "@/presentation/components/AppButton";
import { formatElapsed, formatPlate, formatTime } from "@/shared/utils/formatters";

interface TicketCardProps {
  ticket: Ticket;
  onFinalize: () => void;
  onReprint: () => void;
  finalizing?: boolean;
}

export function TicketCard({ ticket, onFinalize, onReprint, finalizing = false }: TicketCardProps) {
  const isCar = ticket.vehicleType === "car";

  return (
    <AppCard style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.vehicleIcon}>
          <MaterialCommunityIcons name={isCar ? "car" : "motorbike"} size={24} color={colors.primary} />
        </View>

        <View style={styles.plateInfo}>
          <Text style={styles.plate}>{formatPlate(ticket.plate)}</Text>
          {ticket.vehicleModel && <Text style={typography.body}>{ticket.vehicleModel}</Text>}
        </View>

        {ticket.spot && (
          <View style={styles.spotBadge}>
            <Text style={styles.spotText}>{ticket.spot}</Text>
          </View>
        )}
      </View>

      <View style={styles.entryRow}>
        <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
        <Text style={typography.caption}>
          Entrada às {formatTime(ticket.entryTime)} · há {formatElapsed(ticket.entryTime)}
        </Text>
      </View>

      <View style={styles.actionsRow}>
        <AppButton
          label="Dar Saída"
          icon="exit-outline"
          variant="danger"
          size="sm"
          onPress={onFinalize}
          loading={finalizing}
          style={styles.actionButton}
        />
        <AppButton
          label="Reimprimir"
          icon="print-outline"
          variant="secondary"
          size="sm"
          onPress={onReprint}
          disabled={finalizing}
          style={styles.actionButton}
        />
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  vehicleIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  plateInfo: {
    flex: 1,
    gap: 2,
  },
  plate: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.textPrimary,
    letterSpacing: 0.5,
  },
  spotBadge: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  spotText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: "700",
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  actionsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
});
