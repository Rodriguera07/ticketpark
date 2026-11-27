import { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { SafeAreaView } from "react-native-safe-area-context";
import { VehicleType } from "@/domain/entities/Ticket";
import { Reservation } from "@/domain/entities/Reservation";
import { FORM_MAX_WIDTH, ticketColors } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { TicketVehicleTypeSelector } from "@/presentation/components/ticket/TicketVehicleTypeSelector";
import { WebDateField } from "@/presentation/components/ticket/WebDateField";
import { ConfirmDialog } from "@/presentation/components/ConfirmDialog";
import { useReservations } from "@/presentation/contexts/ReservationsContext";
import { useResponsiveLayout } from "@/presentation/contexts/ResponsiveLayoutContext";
import {
  formatPlate,
  formatReservationDateLabel,
  isValidPlate,
  maskPlateInput,
  startOfDay,
  vehicleTypeLabel,
} from "@/shared/utils/formatters";
import { useToast } from "@/presentation/contexts/ToastContext";
import { fontFamily } from "@/presentation/theme/fonts";

function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function ReservationRow({
  reservation,
  position,
  canceling,
  onCancel,
  onPrint,
}: {
  reservation: Reservation;
  position: number;
  canceling: boolean;
  onCancel: () => void;
  onPrint: () => void;
}) {
  return (
    <View style={rowStyles.row}>
      <View style={rowStyles.positionBadge}>
        <Text style={rowStyles.positionBadgeText}>{position}°</Text>
      </View>

      <View style={rowStyles.dateBadge}>
        <Text style={rowStyles.dateBadgeText}>{formatReservationDateLabel(reservation.scheduledDate)}</Text>
      </View>

      <View style={rowStyles.vehicleIcon}>
        <MaterialCommunityIcons
          name={reservation.vehicleType === "car" ? "car" : "motorbike"}
          size={18}
          color={ticketColors.textPrimary}
        />
      </View>

      <View style={rowStyles.info}>
        <Text style={rowStyles.plate}>{formatPlate(reservation.plate)}</Text>
        <Text style={rowStyles.model}>
          {reservation.vehicleModel ? `${reservation.vehicleModel} · ` : ""}
          {vehicleTypeLabel(reservation.vehicleType)}
        </Text>
      </View>

      <Pressable onPress={onPrint} hitSlop={8} style={rowStyles.printButton}>
        <Ionicons name="print-outline" size={18} color={ticketColors.textPrimary} />
      </Pressable>

      <Pressable onPress={onCancel} disabled={canceling} hitSlop={8} style={rowStyles.cancelButton}>
        <Ionicons name="trash-outline" size={18} color={ticketColors.danger} />
      </Pressable>
    </View>
  );
}

export function ReservasScreen() {
  const { reservations, loading, creating, cancelingId, createReservation, cancelReservation, printReservationReceipt } =
    useReservations();
  const { isWideWeb } = useResponsiveLayout();
  const { showToast } = useToast();

  const [formVisible, setFormVisible] = useState(false);
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [scheduledDate, setScheduledDate] = useState(() => startOfDay(new Date()));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [cancelingReservation, setCancelingReservation] = useState<Reservation | null>(null);

  const plateIsValid = isValidPlate(plate);
  const today = useMemo(() => startOfDay(new Date()), []);

  // Lembrete de chegadas iminentes — reservations já vem ordenada por data
  // (ver ReservationApiDataSource), então só precisa contar os rótulos
  // "HOJE"/"AMANHÃ" pra montar o resumo.
  const reminderCounts = useMemo(() => {
    let dueToday = 0;
    let dueTomorrow = 0;
    for (const reservation of reservations) {
      const label = formatReservationDateLabel(reservation.scheduledDate);
      if (label === "HOJE") dueToday += 1;
      else if (label === "AMANHÃ") dueTomorrow += 1;
    }
    return { dueToday, dueTomorrow };
  }, [reservations]);

  const reminderMessage = useMemo(() => {
    const parts: string[] = [];
    if (reminderCounts.dueToday > 0) {
      parts.push(`${reminderCounts.dueToday} chegando hoje`);
    }
    if (reminderCounts.dueTomorrow > 0) {
      parts.push(`${reminderCounts.dueTomorrow} chegando amanhã`);
    }
    return parts.length > 0 ? parts.join(" · ") : null;
  }, [reminderCounts]);

  const resetForm = () => {
    setVehicleType("car");
    setPlate("");
    setModel("");
    setScheduledDate(startOfDay(new Date()));
    setFormVisible(false);
  };

  const handleCreate = async () => {
    await createReservation({
      plate,
      vehicleModel: model.trim() || undefined,
      vehicleType,
      scheduledDate: toDateOnly(scheduledDate),
    });
    resetForm();
  };

  const handleCancel = (reservation: Reservation) => {
    setCancelingReservation(reservation);
  };

  const handleConfirmCancel = () => {
    if (!cancelingReservation) return;
    const id = cancelingReservation.id;
    setCancelingReservation(null);
    cancelReservation(id);
  };

  const handlePrint = async (reservation: Reservation) => {
    const result = await printReservationReceipt(reservation);
    showToast(result.message, result.success ? "success" : "error");
  };

  const handlePickDate = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setPickerOpen(false);
    if (event.type !== "set" || !selected) return;
    setScheduledDate(startOfDay(selected));
  };

  const formCard = (
    <TicketFormCard>
      <Text style={styles.sectionLabel}>Nova reserva</Text>
      <Text style={styles.caption}>
        Escolha o dia da chegada — quando a data marcada começar, o veículo já entra automaticamente no pátio.
      </Text>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>Tipo de Veículo</Text>
        <TicketVehicleTypeSelector value={vehicleType} onChange={setVehicleType} />
      </View>

      <TicketTextField
        label="Placa"
        icon="car-sport-outline"
        value={plate}
        onChangeText={(text) => setPlate(maskPlateInput(text))}
        placeholder="ABC1D23 ou ABC-1234"
        autoCapitalize="characters"
        autoCorrect={false}
      />

      <TicketTextField
        label="Modelo (opcional)"
        icon="pricetag-outline"
        value={model}
        onChangeText={setModel}
        placeholder="Ex: Fiat Argo"
      />

      {Platform.OS === "web" ? (
        <View style={styles.dateField}>
          <Ionicons name="calendar-outline" size={18} color={ticketColors.textMuted} />
          <WebDateField label="Data da reserva" value={scheduledDate} minDate={today} onChange={(date) => setScheduledDate(startOfDay(date))} />
        </View>
      ) : (
        <>
          <Pressable style={styles.dateField} onPress={() => setPickerOpen((value) => !value)}>
            <Ionicons name="calendar-outline" size={18} color={ticketColors.textMuted} />
            <View>
              <Text style={styles.dateLabel}>Data da reserva</Text>
              <Text style={styles.dateValue}>{scheduledDate.toLocaleDateString("pt-BR")}</Text>
            </View>
          </Pressable>

          {pickerOpen && (
            <DateTimePicker
              value={scheduledDate}
              mode="date"
              display={Platform.OS === "ios" ? "inline" : "default"}
              minimumDate={today}
              onChange={handlePickDate}
            />
          )}

          {Platform.OS === "ios" && pickerOpen && (
            <TicketButton label="Concluir" variant="secondary" onPress={() => setPickerOpen(false)} />
          )}
        </>
      )}

      <View style={styles.formActions}>
        <TicketButton label="Cancelar" variant="secondary" onPress={resetForm} style={styles.formActionButton} />
        <TicketButton
          label="Reservar vaga"
          icon="calendar-outline"
          onPress={handleCreate}
          disabled={!plateIsValid}
          loading={creating}
          style={styles.formActionButton}
        />
      </View>
    </TicketFormCard>
  );

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={isWideWeb ? styles.contentWide : styles.contentNarrow}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextGroup}>
            <Text style={styles.title}>Reservas</Text>
            <Text style={styles.subtitle}>Agende a chegada de um veículo para um dia futuro</Text>
          </View>
          {!formVisible && (
            <Pressable style={styles.newButton} onPress={() => setFormVisible(true)}>
              <Ionicons name="add" size={18} color={ticketColors.accentText} />
              <Text style={styles.newButtonLabel}>Nova reserva</Text>
            </Pressable>
          )}
        </View>

        {formVisible && formCard}

        {!formVisible && reminderMessage && (
          <View style={styles.reminderBanner}>
            <Ionicons name="alarm-outline" size={20} color={ticketColors.accent} />
            <View style={styles.reminderTextGroup}>
              <Text style={styles.reminderTitle}>Lembrete de chegada</Text>
              <Text style={styles.reminderSubtitle}>{reminderMessage}</Text>
            </View>
          </View>
        )}

        {!loading && reservations.length === 0 && !formVisible && (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={32} color={ticketColors.pageTitleMuted} />
            <Text style={styles.emptyText}>Nenhuma reserva agendada</Text>
          </View>
        )}

        {reservations.length > 0 && (
          <View style={styles.list}>
            {reservations.map((reservation, index) => (
              <ReservationRow
                key={reservation.id}
                reservation={reservation}
                position={index + 1}
                canceling={cancelingId === reservation.id}
                onCancel={() => handleCancel(reservation)}
                onPrint={() => handlePrint(reservation)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={cancelingReservation != null}
        title="Cancelar reserva"
        message={`Cancelar a reserva de ${cancelingReservation ? formatPlate(cancelingReservation.plate) : ""}?`}
        confirmLabel="Cancelar reserva"
        cancelLabel="Voltar"
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelingReservation(null)}
      />
    </SafeAreaView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  contentNarrow: {
    padding: 16,
    gap: 16,
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  contentWide: {
    padding: 24,
    paddingBottom: 48,
    gap: 20,
    width: "100%",
    maxWidth: 640,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 12,
  },
  headerTextGroup: {
    flex: 1,
    minWidth: 180,
  },
  title: {
    fontSize: 28,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: fontFamily("medium"),
    color: ticketColors.pageTitleMuted,
    marginTop: 2,
  },
  newButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: ticketColors.accent,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 40,
    flexShrink: 0,
  },
  newButtonLabel: {
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ticketColors.accentText,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  caption: {
    fontSize: 13,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  dateField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  dateLabel: {
    fontSize: 11,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textMuted,
  },
  dateValue: {
    fontSize: 15,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  formActions: {
    flexDirection: "row",
    gap: 12,
  },
  formActionButton: {
    flex: 1,
  },
  reminderBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: ticketColors.cardAlt,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  reminderTextGroup: {
    flex: 1,
    gap: 2,
  },
  reminderTitle: {
    fontSize: 13.5,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  reminderSubtitle: {
    fontSize: 12.5,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textMuted,
  },
  list: {
    gap: 10,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 48,
  },
  emptyText: {
    fontSize: 15,
    color: ticketColors.pageTitleMuted,
  },
});

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: ticketColors.card,
    borderRadius: 16,
    padding: 14,
  },
  positionBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.grayBg,
    flexShrink: 0,
  },
  positionBadgeText: {
    fontSize: 11,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textMuted,
  },
  dateBadge: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  dateBadgeText: {
    fontSize: 10,
    fontFamily: fontFamily("extrabold"),
    letterSpacing: 0.5,
    color: ticketColors.textMuted,
  },
  vehicleIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.cardAlt,
  },
  info: {
    flex: 1,
    gap: 1,
  },
  plate: {
    fontSize: 15,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  model: {
    fontSize: 12,
    color: ticketColors.textMuted,
  },
  printButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  cancelButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.dangerBg,
  },
});
