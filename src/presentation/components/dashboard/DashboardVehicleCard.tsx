import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Ticket } from "@/domain/entities/Ticket";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont } from "@/presentation/theme/fonts";
import { formatElapsed, formatPlate, formatTicketNumber, formatTime } from "@/shared/utils/formatters";

interface DashboardVehicleCardProps {
  ticket: Ticket;
  onFinalize: () => void;
  onReprint: () => void;
  onCancelEntry: () => void;
  finalizing?: boolean;
  canceling?: boolean;
  /** Modo de seleção em lote — quando ativo, o selo lateral vira checkbox, o bilhete inteiro fica tocável e as ações individuais somem. */
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  /** Fora do modo de seleção, tocar no bilhete abre o histórico desse veículo. */
  onOpenHistory?: () => void;
  /** Placa já tem pelo menos uma saída fechada no histórico da conta (2ª visita em diante). */
  isReturning?: boolean;
}

const STUB_WIDTH = 52;
const NOTCH_SIZE = 12;

/**
 * Card compacto no formato "bilhete de estacionamento": um selo lateral
 * (ícone do veículo + vaga) separado do corpo por uma costura pontilhada com
 * entalhes semicirculares (como um ticket destacável de verdade) — ver
 * `ticketColors.notch`, criado na fundação do redesign mas só usado aqui.
 * O bilhete inteiro reage a hover/toque (não só os botões) pra não parecer
 * estático; em modo de seleção, tocar em qualquer parte dele alterna o check.
 */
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
  onOpenHistory,
  isReturning = false,
}: DashboardVehicleCardProps) {
  const [hovered, setHovered] = useState(false);
  const isCar = ticket.vehicleType === "car";
  const stubBg = isCar ? ticketColors.accentMuted : ticketColors.motoMuted;
  const stubTint = isCar ? ticketColors.accent : ticketColors.motoAccentEnd;

  return (
    <Pressable
      onPress={selectable ? () => onToggleSelect?.() : onOpenHistory}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole={selectable ? "checkbox" : "button"}
      accessibilityState={selectable ? { checked: selected } : undefined}
      accessibilityLabel={
        (selectable ? `Selecionar ${formatPlate(ticket.plate)}` : `Ver histórico de ${formatPlate(ticket.plate)}`) +
        (isReturning ? ", cliente frequente" : "")
      }
      style={({ pressed }) => [
        styles.card,
        isReturning && styles.cardReturning,
        hovered && styles.cardHovered,
        selected && styles.cardSelected,
        pressed && selectable && styles.cardPressed,
      ]}
    >
      <View style={[styles.stub, { backgroundColor: stubBg }]}>
        {selectable ? (
          <View style={[styles.stubCheckbox, selected && styles.stubCheckboxChecked]}>
            {selected && <Ionicons name="checkmark" size={12} color={ticketColors.accentText} />}
          </View>
        ) : (
          <MaterialCommunityIcons name={isCar ? "car" : "motorbike"} size={18} color={stubTint} />
        )}
        <Text style={[styles.stubSpot, { color: stubTint }]} numberOfLines={1}>
          {ticket.spot ?? "—"}
        </Text>
      </View>

      <View style={styles.seam} pointerEvents="none">
        <View style={styles.notchTop} />
        <View style={styles.seamLine} />
        <View style={styles.notchBottom} />
      </View>

      <View style={styles.body}>
        <View style={styles.bodyHeader}>
          <View style={styles.plateGroup}>
            <Text style={styles.plate} numberOfLines={1}>
              {formatPlate(ticket.plate)}
            </Text>
            {isReturning && (
              <View style={styles.returningBadge}>
                <Ionicons name="repeat" size={10} color={ticketColors.violet} />
                <Text style={styles.returningBadgeLabel}>Frequente</Text>
              </View>
            )}
          </View>
          <Text style={styles.ticketNumber}>#{formatTicketNumber(ticket.id)}</Text>
        </View>

        {ticket.vehicleModel ? (
          <Text style={styles.model} numberOfLines={1}>
            {ticket.vehicleModel}
          </Text>
        ) : null}

        <View style={styles.entryRow}>
          <Ionicons name="time-outline" size={11} color={ticketColors.textMuted} />
          <Text style={styles.entryText} numberOfLines={1}>
            {formatTime(ticket.entryTime)} · há {formatElapsed(ticket.entryTime)}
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
                <ActivityIndicator size="small" color={ticketColors.accentText} />
              ) : (
                <>
                  <Ionicons name="exit-outline" size={13} color={ticketColors.accentText} />
                  <Text style={styles.primaryButtonLabel}>Saída</Text>
                </>
              )}
            </Pressable>
            <Pressable
              onPress={onReprint}
              disabled={finalizing || canceling}
              style={({ pressed }) => [styles.secondaryButtonCompact, pressed && styles.buttonPressed]}
            >
              <Ionicons name="print-outline" size={14} color={ticketColors.accent} />
            </Pressable>
            <Pressable
              onPress={onCancelEntry}
              disabled={finalizing || canceling}
              style={({ pressed }) => [styles.cancelButtonCompact, pressed && styles.buttonPressed]}
            >
              {canceling ? (
                <ActivityIndicator size="small" color={ticketColors.danger} />
              ) : (
                <Ionicons name="close-outline" size={15} color={ticketColors.danger} />
              )}
            </Pressable>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: ticketColors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    overflow: "hidden",
    ...cardShadow,
  },
  cardHovered: {
    borderColor: ticketColors.accentAlt,
    backgroundColor: ticketColors.cardAlt,
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: ticketColors.accent,
  },
  cardPressed: {
    opacity: 0.9,
  },
  // Borda violeta sutil marca "cliente frequente" sem abrir o histórico —
  // reaproveita a cor semântica `violet` (categoria "moto" em Reservas) sem
  // conflito aqui, já que o tipo de veículo neste card usa o cyan do `stub`.
  cardReturning: {
    borderColor: ticketColors.violet,
  },
  stub: {
    width: STUB_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
  },
  stubCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  stubCheckboxChecked: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
  stubSpot: {
    width: "100%",
    fontSize: 12,
    fontFamily: monoFont("semibold"),
    textAlign: "center",
  },
  seam: {
    width: 1,
    alignItems: "center",
  },
  seamLine: {
    flex: 1,
    width: 1,
    borderLeftWidth: 1,
    borderStyle: "dashed",
    borderColor: ticketColors.inputBorder,
  },
  notchTop: {
    position: "absolute",
    top: -NOTCH_SIZE / 2,
    left: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: ticketColors.notch,
  },
  notchBottom: {
    position: "absolute",
    bottom: -NOTCH_SIZE / 2,
    left: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: ticketColors.notch,
  },
  body: {
    flex: 1,
    minWidth: 0,
    padding: 10,
    gap: 4,
    justifyContent: "center",
  },
  bodyHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 6,
  },
  plateGroup: {
    flexDirection: "row",
    alignItems: "baseline",
    flexShrink: 1,
    minWidth: 0,
    gap: 6,
  },
  plate: {
    fontSize: 15,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textPrimary,
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  returningBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: ticketColors.violetBg,
  },
  returningBadgeLabel: {
    fontSize: 9,
    fontFamily: bodyFont("bold"),
    color: ticketColors.violet,
  },
  ticketNumber: {
    fontSize: 9.5,
    fontFamily: monoFont("regular"),
    color: ticketColors.textFaint,
  },
  model: {
    fontSize: 11,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  entryText: {
    fontSize: 10.5,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    flexShrink: 1,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
  },
  primaryButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: ticketColors.accent,
  },
  primaryButtonLabel: {
    fontSize: 11.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  secondaryButtonCompact: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: ticketColors.accentMuted,
  },
  cancelButtonCompact: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: ticketColors.dangerBg,
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
