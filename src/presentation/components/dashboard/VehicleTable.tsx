import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Ticket } from "@/domain/entities/Ticket";
import { ParkingConfig } from "@/domain/entities/ParkingConfig";
import { calculateTicketAmount } from "@/domain/entities/PricingCalculator";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatElapsed, formatPlate, formatTime } from "@/shared/utils/formatters";
import { Checkbox } from "@/presentation/components/dashboard/Checkbox";

interface VehicleTableProps {
  tickets: Ticket[];
  config: ParkingConfig;
  finalizingIds: string[];
  cancelingEntryId: string | null;
  selectedIds: string[];
  bulkFinalizing: boolean;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onBulkFinalizeRequest: () => void;
  onClearSelection: () => void;
  onFinalize: (ticket: Ticket) => void;
  onReprint: (ticket: Ticket) => void;
  onCancelEntry: (ticket: Ticket) => void;
}

// Valor "corrente" de um ticket ainda ativo — reaproveita a mesma calculadora
// usada na saída, simulando o fechamento agora mesmo. É uma estimativa: só
// vira valor definitivo quando o operador de fato der o check-out.
function estimateCurrentAmount(config: ParkingConfig, ticket: Ticket): number {
  return calculateTicketAmount(
    config,
    ticket.vehicleType,
    ticket.entryTime,
    new Date().toISOString(),
    ticket.billingMode ?? undefined
  ).totalAmount;
}

const MIN_TABLE_WIDTH = 730;

export function VehicleTable({
  tickets,
  config,
  finalizingIds,
  cancelingEntryId,
  selectedIds,
  bulkFinalizing,
  onToggleSelect,
  onToggleSelectAll,
  onBulkFinalizeRequest,
  onClearSelection,
  onFinalize,
  onReprint,
  onCancelEntry,
}: VehicleTableProps) {
  const allSelected = tickets.length > 0 && selectedIds.length === tickets.length;
  // Chave única do elemento (linha/botão) sob o mouse — um único estado em
  // vez de um hook de hover por linha/botão, já que essas células nascem de
  // um .map() e não podem chamar hooks individualmente.
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  return (
    <View style={styles.wrapper}>
      {selectedIds.length > 0 && (
        <View style={styles.selectionBar}>
          <Text style={styles.selectionText}>
            {selectedIds.length} veículo{selectedIds.length === 1 ? "" : "s"} selecionado{selectedIds.length === 1 ? "" : "s"}
          </Text>
          <View style={styles.selectionActions}>
            <Pressable
              onPress={onClearSelection}
              disabled={bulkFinalizing}
              hitSlop={6}
              onHoverIn={() => setHoveredKey("clear")}
              onHoverOut={() => setHoveredKey((current) => (current === "clear" ? null : current))}
            >
              <Text style={[styles.selectionClearText, hoveredKey === "clear" && styles.selectionClearTextHovered]}>
                Cancelar seleção
              </Text>
            </Pressable>
            <Pressable
              onPress={onBulkFinalizeRequest}
              disabled={bulkFinalizing}
              onHoverIn={() => setHoveredKey("bulk")}
              onHoverOut={() => setHoveredKey((current) => (current === "bulk" ? null : current))}
              style={({ pressed }) => [styles.bulkButton, (pressed || hoveredKey === "bulk") && styles.checkoutButtonPressed]}
            >
              {bulkFinalizing ? (
                <ActivityIndicator size="small" color={ticketColors.accentText} />
              ) : (
                <>
                  <Ionicons name="exit-outline" size={14} color={ticketColors.accentText} />
                  <Text style={styles.checkoutButtonText}>Check-out em lote</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ minWidth: MIN_TABLE_WIDTH, width: "100%" }}>
          <View style={styles.headerRow}>
            <View style={styles.colCheckbox}>
              <Checkbox checked={allSelected} onPress={onToggleSelectAll} accessibilityLabel="Selecionar todos os veículos" />
            </View>
            <Text style={[styles.headerCell, styles.colPlate]}>PLACA</Text>
            <Text style={[styles.headerCell, styles.colVehicle]}>VEÍCULO</Text>
            <Text style={[styles.headerCell, styles.colTime]}>ENTRADA</Text>
            <Text style={[styles.headerCell, styles.colSpot]}>VAGA</Text>
            <Text style={[styles.headerCell, styles.colTime]}>TEMPO</Text>
            <Text style={[styles.headerCell, styles.colValue, styles.right]}>VALOR</Text>
            <Text style={[styles.headerCell, styles.colActions, styles.right]}>AÇÃO</Text>
          </View>

          {tickets.map((ticket, index) => {
            const isCar = ticket.vehicleType === "car";
            const isBusy = finalizingIds.includes(ticket.id) || cancelingEntryId === ticket.id;
            const isSelected = selectedIds.includes(ticket.id);
            const rowKey = `row:${ticket.id}`;
            const isRowHovered = !isSelected && hoveredKey === rowKey;

            return (
              <Pressable
                key={ticket.id}
                onHoverIn={() => setHoveredKey(rowKey)}
                onHoverOut={() => setHoveredKey((current) => (current === rowKey ? null : current))}
                style={[
                  styles.row,
                  index === tickets.length - 1 && styles.rowLast,
                  isSelected && styles.rowSelected,
                  isRowHovered && styles.rowHovered,
                ]}
              >
                <View style={styles.colCheckbox}>
                  <Checkbox
                    checked={isSelected}
                    onPress={() => onToggleSelect(ticket.id)}
                    disabled={isBusy}
                    accessibilityLabel={`Selecionar ${formatPlate(ticket.plate)}`}
                  />
                </View>

                <View style={styles.colPlate}>
                  <View style={styles.plate}>
                    <Text style={styles.plateText}>{formatPlate(ticket.plate)}</Text>
                  </View>
                </View>

                <View style={styles.colVehicle}>
                  <View style={styles.vehicleCell}>
                    <MaterialCommunityIcons name={isCar ? "car" : "motorbike"} size={16} color={ticketColors.textMuted} />
                    <Text style={styles.vehicleText} numberOfLines={1}>
                      {ticket.vehicleModel || (isCar ? "Carro" : "Moto")}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.cellMuted, styles.colTime]}>{formatTime(ticket.entryTime)}</Text>

                <View style={styles.colSpot}>
                  <View style={styles.spotPill}>
                    <Text style={styles.spotPillText}>{ticket.spot ?? "—"}</Text>
                  </View>
                </View>

                <Text style={[styles.cellMuted, styles.colTime]}>há {formatElapsed(ticket.entryTime)}</Text>

                <Text style={[styles.cellValue, styles.colValue, styles.right]}>
                  {CURRENCY_FORMATTER.format(estimateCurrentAmount(config, ticket))}
                </Text>

                <View style={[styles.colActions, styles.actionsCell]}>
                  <Pressable
                    onPress={() => onFinalize(ticket)}
                    disabled={isBusy}
                    onHoverIn={() => setHoveredKey(`checkout:${ticket.id}`)}
                    onHoverOut={() => setHoveredKey((current) => (current === `checkout:${ticket.id}` ? null : current))}
                    style={({ pressed }) => [
                      styles.checkoutButton,
                      (pressed || hoveredKey === `checkout:${ticket.id}`) && styles.checkoutButtonPressed,
                    ]}
                  >
                    {finalizingIds.includes(ticket.id) ? (
                      <ActivityIndicator size="small" color={ticketColors.accentText} />
                    ) : (
                      <>
                        <Ionicons name="exit-outline" size={14} color={ticketColors.accentText} />
                        <Text style={styles.checkoutButtonText}>Check-out</Text>
                      </>
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => onReprint(ticket)}
                    disabled={isBusy}
                    hitSlop={6}
                    onHoverIn={() => setHoveredKey(`reprint:${ticket.id}`)}
                    onHoverOut={() => setHoveredKey((current) => (current === `reprint:${ticket.id}` ? null : current))}
                    style={({ pressed }) => [
                      styles.reprintButton,
                      (pressed || hoveredKey === `reprint:${ticket.id}`) && styles.reprintButtonPressed,
                    ]}
                  >
                    {({ pressed }) => (
                      <Ionicons
                        name="print-outline"
                        size={15}
                        color={pressed || hoveredKey === `reprint:${ticket.id}` ? ticketColors.accentText : ticketColors.accent}
                      />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => onCancelEntry(ticket)}
                    disabled={isBusy}
                    hitSlop={6}
                    onHoverIn={() => setHoveredKey(`cancel:${ticket.id}`)}
                    onHoverOut={() => setHoveredKey((current) => (current === `cancel:${ticket.id}` ? null : current))}
                    style={({ pressed }) => [
                      styles.cancelButton,
                      (pressed || hoveredKey === `cancel:${ticket.id}`) && styles.cancelButtonPressed,
                    ]}
                  >
                    {({ pressed }) =>
                      cancelingEntryId === ticket.id ? (
                        <ActivityIndicator size="small" color={ticketColors.danger} />
                      ) : (
                        <Ionicons
                          name="close-outline"
                          size={16}
                          color={pressed || hoveredKey === `cancel:${ticket.id}` ? "#FFFFFF" : ticketColors.danger}
                        />
                      )
                    }
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: ticketColors.card,
    borderRadius: radius.lg,
    ...cardShadow,
  },
  selectionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: ticketColors.accentMuted,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderBottomWidth: 1,
    borderBottomColor: ticketColors.line,
  },
  selectionText: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: ticketColors.accent,
  },
  selectionActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  selectionClearText: {
    fontSize: 12.5,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textMuted,
  },
  selectionClearTextHovered: {
    color: ticketColors.textPrimary,
  },
  bulkButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: ticketColors.accent,
    borderRadius: 9,
    paddingHorizontal: 14,
    height: 34,
    minWidth: 150,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: ticketColors.line,
  },
  headerCell: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
    letterSpacing: 0.4,
    color: ticketColors.textFaint,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: ticketColors.line,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowSelected: {
    backgroundColor: ticketColors.cardAlt,
  },
  rowHovered: {
    backgroundColor: ticketColors.grayBg,
  },
  colCheckbox: { width: 34 },
  colPlate: { width: 90 },
  colVehicle: { flex: 1, minWidth: 100 },
  colTime: { width: 74 },
  colSpot: { width: 56 },
  colValue: { width: 76 },
  colActions: { width: 190 },
  right: { textAlign: "right" },
  plate: {
    alignSelf: "flex-start",
    minWidth: 78,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: ticketColors.cardAlt,
    borderWidth: 1.5,
    borderColor: ticketColors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  plateText: {
    fontSize: 12,
    fontFamily: fontFamily("extrabold"),
    letterSpacing: 0.5,
    color: ticketColors.textPrimary,
  },
  vehicleCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  vehicleText: {
    fontSize: 13.5,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textPrimary,
    flexShrink: 1,
  },
  cellMuted: {
    fontSize: 13,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
  },
  cellValue: {
    fontSize: 13.5,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
  },
  spotPill: {
    alignSelf: "flex-start",
    backgroundColor: ticketColors.greenBg,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  spotPillText: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
    color: ticketColors.greenStrong,
  },
  actionsCell: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  checkoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: ticketColors.accent,
    borderRadius: 9,
    paddingHorizontal: 12,
    height: 30,
  },
  checkoutButtonPressed: {
    backgroundColor: ticketColors.pageTitleMuted,
    transform: [{ scale: 0.97 }],
  },
  checkoutButtonText: {
    fontSize: 12,
    fontFamily: fontFamily("bold"),
    color: ticketColors.accentText,
  },
  reprintButton: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.accentMuted,
  },
  reprintButtonPressed: {
    backgroundColor: ticketColors.accent,
  },
  cancelButton: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.dangerBg,
  },
  cancelButtonPressed: {
    backgroundColor: ticketColors.danger,
  },
  buttonPressed: {
    opacity: 0.7,
  },
});
