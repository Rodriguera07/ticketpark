import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { VehicleType } from "@/domain/entities/Ticket";
import { Reservation } from "@/domain/entities/Reservation";
import { FORM_MAX_WIDTH, ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { TicketVehicleTypeSelector } from "@/presentation/components/ticket/TicketVehicleTypeSelector";
import { ConfirmDialog } from "@/presentation/components/ConfirmDialog";
import { PlateBadge } from "@/presentation/components/ui/PlateBadge";
import { Pill } from "@/presentation/components/ui/Pill";
import { useReservations } from "@/presentation/contexts/ReservationsContext";
import { useResponsiveLayout } from "@/presentation/contexts/ResponsiveLayoutContext";
import {
  formatPlate,
  formatReservationDateLabel,
  isValidPlate,
  maskPlateInput,
  dateOnlyToDate,
  startOfDay,
  todayInBrazil,
  vehicleTypeLabel,
} from "@/shared/utils/formatters";
import { useToast } from "@/presentation/contexts/ToastContext";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const WEEKDAY_LETTERS = ["D", "S", "T", "Q", "Q", "S", "S"];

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

      <PlateBadge plate={reservation.plate} size="sm" />

      <View style={rowStyles.info}>
        <View style={rowStyles.infoTopRow}>
          <MaterialCommunityIcons
            name={reservation.vehicleType === "car" ? "car" : "motorbike"}
            size={14}
            color={ticketColors.textMuted}
          />
          <Text style={rowStyles.model} numberOfLines={1}>
            {reservation.vehicleModel ? `${reservation.vehicleModel} · ` : ""}
            {vehicleTypeLabel(reservation.vehicleType)}
          </Text>
        </View>
        <View style={rowStyles.badgeRow}>
          <View style={rowStyles.dateBadge}>
            <Text style={rowStyles.dateBadgeText}>{formatReservationDateLabel(reservation.scheduledDate)}</Text>
          </View>
          <Pill label="CONFIRMADA" tone="success" />
        </View>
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

interface CalendarCell {
  key: string;
  day: number | null;
  dateOnly: string | null;
  isPast: boolean;
  isToday: boolean;
  hasReservations: boolean;
  isSelected: boolean;
}

/**
 * Grade de 7 colunas do mês em exibição — equivalente ao calendário da
 * referência, mas com o mês/dia "de hoje" reais (`new Date()`), não um mês
 * fixo de demonstração, e navegação de mês real (a referência não precisava
 * disso porque o mock usava sempre o mesmo mês hardcoded).
 */
function ReservationCalendar({
  reservations,
  selectedDate,
  onSelectDate,
  allowDeselect = true,
  hint = "TOQUE NUM DIA",
}: {
  reservations: Reservation[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
  allowDeselect?: boolean;
  hint?: string;
}) {
  const [viewDate, setViewDate] = useState(() => {
    const base = selectedDate ? dateOnlyToDate(selectedDate) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const todayOnly = toDateOnly(new Date());

  const datesWithReservations = useMemo(() => {
    const set = new Set<string>();
    for (const reservation of reservations) set.add(reservation.scheduledDate);
    return set;
  }, [reservations]);

  const cells = useMemo<CalendarCell[]>(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const result: CalendarCell[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      result.push({ key: `blank-${i}`, day: null, dateOnly: null, isPast: false, isToday: false, hasReservations: false, isSelected: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateOnly = toDateOnly(new Date(year, month, day));
      result.push({
        key: dateOnly,
        day,
        dateOnly,
        isPast: dateOnly < todayOnly,
        isToday: dateOnly === todayOnly,
        hasReservations: datesWithReservations.has(dateOnly),
        isSelected: dateOnly === selectedDate,
      });
    }
    return result;
  }, [viewDate, todayOnly, datesWithReservations, selectedDate]);

  return (
    <View style={calendarStyles.card}>
      <View style={calendarStyles.headRow}>
        <View style={calendarStyles.navGroup}>
          <Pressable
            hitSlop={8}
            onPress={() => setViewDate((d) => new Date(d.getFullYear() - 1, d.getMonth(), 1))}
            accessibilityLabel="Ano anterior"
          >
            <Ionicons name="play-back" size={16} color={ticketColors.textMuted} />
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={() => setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
            accessibilityLabel="Mês anterior"
          >
            <Ionicons name="chevron-back" size={18} color={ticketColors.textMuted} />
          </Pressable>
        </View>
        <Text style={calendarStyles.monthLabel}>
          {MONTH_NAMES[viewDate.getMonth()]} {viewDate.getFullYear()}
        </Text>
        <View style={calendarStyles.navGroup}>
          <Pressable
            hitSlop={8}
            onPress={() => setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
            accessibilityLabel="Próximo mês"
          >
            <Ionicons name="chevron-forward" size={18} color={ticketColors.textMuted} />
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={() => setViewDate((d) => new Date(d.getFullYear() + 1, d.getMonth(), 1))}
            accessibilityLabel="Próximo ano"
          >
            <Ionicons name="play-forward" size={16} color={ticketColors.textMuted} />
          </Pressable>
        </View>
      </View>
      <Text style={calendarStyles.hint}>{hint}</Text>

      <View style={calendarStyles.weekdayRow}>
        {WEEKDAY_LETTERS.map((letter, index) => (
          <Text key={`${letter}-${index}`} style={calendarStyles.weekdayLabel}>
            {letter}
          </Text>
        ))}
      </View>

      <View style={calendarStyles.grid}>
        {cells.map((cell) => {
          if (cell.day == null) {
            return <View key={cell.key} style={calendarStyles.cellSlot} />;
          }
          const disabled = cell.isPast;
          return (
            <View key={cell.key} style={calendarStyles.cellSlot}>
              <Pressable
                disabled={disabled}
                onPress={() => onSelectDate(cell.isSelected && allowDeselect ? null : cell.dateOnly)}
                style={[
                  calendarStyles.cell,
                  cell.isToday && calendarStyles.cellToday,
                  cell.hasReservations && calendarStyles.cellHas,
                  cell.isSelected && calendarStyles.cellSelected,
                  disabled && calendarStyles.cellPast,
                ]}
              >
                <Text
                  style={[
                    calendarStyles.cellLabel,
                    disabled && calendarStyles.cellLabelPast,
                    cell.isSelected && calendarStyles.cellLabelSelected,
                  ]}
                >
                  {cell.day}
                </Text>
                {cell.hasReservations && <View style={[calendarStyles.cellDot, cell.isSelected && calendarStyles.cellDotSelected]} />}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function ReservasScreen() {
  const { reservations, loading, creating, cancelingId, createReservation, cancelReservation, printReservationReceipt } =
    useReservations();
  const { isWideWeb } = useResponsiveLayout();
  const { showToast } = useToast();

  // Vindo do histórico de um veículo no Painel ("Reservar para este veículo")
  // chega com placa/modelo/tipo já preenchidos via query params — abre o
  // formulário direto em vez de deixar o operador reabrir e redigitar tudo.
  const { prefillPlate, prefillModel, prefillVehicleType } = useLocalSearchParams<{
    prefillPlate?: string;
    prefillModel?: string;
    prefillVehicleType?: string;
  }>();

  const [formVisible, setFormVisible] = useState(() => Boolean(prefillPlate));
  const [vehicleType, setVehicleType] = useState<VehicleType>(() =>
    prefillVehicleType === "motorcycle" ? "motorcycle" : "car"
  );
  const [plate, setPlate] = useState(() => (prefillPlate ? maskPlateInput(prefillPlate) : ""));
  const [model, setModel] = useState(() => prefillModel ?? "");
  const [scheduledDate, setScheduledDate] = useState(() => startOfDay(new Date()));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [cancelingReservation, setCancelingReservation] = useState<Reservation | null>(null);
  const [dayFilter, setDayFilter] = useState<string | null>(null);

  // A aba fica montada: sem isso, só o primeiro "Reservar para este veículo"
  // preenchia o formulário.
  useEffect(() => {
    if (!prefillPlate) return;
    setPlate(maskPlateInput(prefillPlate));
    setModel(prefillModel ?? "");
    setVehicleType(prefillVehicleType === "motorcycle" ? "motorcycle" : "car");
    setFormVisible(true);
    // Consome os parâmetros, pra mesma placa poder ser enviada de novo depois.
    router.setParams({ prefillPlate: "", prefillModel: "", prefillVehicleType: "" });
  }, [prefillPlate, prefillModel, prefillVehicleType]);

  const plateIsValid = isValidPlate(plate);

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

  const visibleReservations = useMemo(() => {
    if (!dayFilter) return reservations;
    return reservations.filter((reservation) => reservation.scheduledDate === dayFilter);
  }, [reservations, dayFilter]);

  const resetForm = () => {
    setVehicleType("car");
    setPlate("");
    setModel("");
    setScheduledDate(startOfDay(new Date()));
    setFormVisible(false);
  };

  const handleCreate = async () => {
    const dateOnly = toDateOnly(scheduledDate);
    try {
      await createReservation({
        plate,
        vehicleModel: model.trim() || undefined,
        vehicleType,
        scheduledDate: dateOnly,
      });
      resetForm();
      // Filtro em outro dia esconderia a reserva recém-criada.
      if (dayFilter && dayFilter !== dateOnly) setDayFilter(null);
      showToast(
        dateOnly <= todayInBrazil()
          ? "Reserva para hoje: o veículo já entrou no pátio."
          : `Reserva salva para ${dateOnlyToDate(dateOnly).toLocaleDateString("pt-BR")}`,
        "success"
      );
    } catch (error) {
      // Sem isso, uma reserva rejeitada (placa já ativa no pátio, ou já
      // reservada nesse dia — ver CreateReservationUseCase) falhava em
      // silêncio: o formulário continuava aberto sem nenhum aviso do motivo.
      showToast(error instanceof Error ? error.message : "Não foi possível criar a reserva.", "error");
    }
  };

  const handleCancel = (reservation: Reservation) => {
    setCancelingReservation(reservation);
  };

  const handleConfirmCancel = async () => {
    if (!cancelingReservation) return;
    const removed = cancelingReservation;
    setCancelingReservation(null);
    try {
      await cancelReservation(removed.id);
    } catch (error) {
      // Sem isso, uma falha aqui (rede, conflito de versão) ficava em
      // silêncio — o botão simplesmente não fazia nada visível.
      showToast(error instanceof Error ? error.message : "Não foi possível excluir a reserva.", "error");
      return;
    }
    showToast(`Reserva de ${formatPlate(removed.plate)} excluída`, "success", {
      label: "Desfazer",
      // Recria a reserva com os mesmos dados — não é um "desfazer" de
      // verdade no servidor (ganha um id novo), mas o efeito pro operador é
      // o mesmo: a chegada volta pra lista.
      onPress: () => {
        createReservation({
          plate: removed.plate,
          vehicleModel: removed.vehicleModel,
          vehicleType: removed.vehicleType,
          scheduledDate: removed.scheduledDate,
        }).catch((error) => {
          // Sem isso, a exclusão original (que deu certo) somada a uma falha
          // silenciosa aqui deixava o operador crente que o "desfazer"
          // funcionou, com a reserva perdida de verdade.
          showToast(
            error instanceof Error ? error.message : "Não foi possível desfazer a exclusão da reserva.",
            "error"
          );
        });
      },
    });
  };

  const handlePrint = async (reservation: Reservation) => {
    const result = await printReservationReceipt(reservation);
    showToast(result.message, result.success ? "success" : "error");
  };

  const handleCalendarSelect = (date: string | null) => {
    setDayFilter(date);
    // Com o formulário aberto, tocar num dia do calendário já define a data da reserva.
    if (date && formVisible) setScheduledDate(dateOnlyToDate(date));
  };

  const startReservationForDay = () => {
    if (!dayFilter) return;
    setScheduledDate(dateOnlyToDate(dayFilter));
    setPickerOpen(false);
    setFormVisible(true);
  };

  // Com um dia escolhido no calendário, "Nova reserva" usa esse dia — antes
  // abria com a data de hoje e o carro ia direto para o pátio.
  const openNewReservation = () => (dayFilter ? startReservationForDay() : setFormVisible(true));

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

      <Pressable style={styles.dateField} onPress={() => setPickerOpen((value) => !value)}>
        <Ionicons name="calendar-outline" size={18} color={ticketColors.textMuted} />
        <View style={{ flex: 1 }}>
          <Text style={styles.dateLabel}>Data da reserva</Text>
          <Text style={styles.dateValue}>{scheduledDate.toLocaleDateString("pt-BR")}</Text>
        </View>
        <Ionicons name={pickerOpen ? "chevron-up" : "chevron-down"} size={18} color={ticketColors.textMuted} />
      </Pressable>

      {pickerOpen && (
        <ReservationCalendar
          reservations={[]}
          selectedDate={toDateOnly(scheduledDate)}
          allowDeselect={false}
          hint="ESCOLHA O DIA DA RESERVA"
          onSelectDate={(date) => {
            if (!date) return;
            setScheduledDate(dateOnlyToDate(date));
            setPickerOpen(false);
          }}
        />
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

  const listSection = (
    <>
      <View style={styles.headerRow}>
        <View style={styles.headerTextGroup}>
          <Text style={styles.title}>Reservas</Text>
          <Text style={styles.subtitle}>Agende a chegada de um veículo para um dia futuro</Text>
        </View>
        {!formVisible && (
          <Pressable style={styles.newButton} onPress={openNewReservation}>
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

      {!formVisible && dayFilter && (
        <View style={styles.dayFilterRow}>
          <Text style={styles.dayFilterText}>Mostrando só o dia selecionado no calendário</Text>
          <Pressable onPress={() => setDayFilter(null)} hitSlop={8}>
            <Text style={styles.dayFilterClear}>Ver todas ×</Text>
          </Pressable>
        </View>
      )}

      {!formVisible && dayFilter && (
        <TicketButton
          label={`Reservar vaga em ${dateOnlyToDate(dayFilter).toLocaleDateString("pt-BR")}`}
          icon="calendar-outline"
          onPress={startReservationForDay}
        />
      )}

      {!loading && visibleReservations.length === 0 && !formVisible && (
        <View style={styles.emptyState}>
          <Ionicons name="calendar-outline" size={32} color={ticketColors.pageTitleMuted} />
          <Text style={styles.emptyText}>{dayFilter ? "Nenhuma reserva neste dia" : "Nenhuma reserva agendada"}</Text>
        </View>
      )}

      {visibleReservations.length > 0 && (
        <View style={styles.list}>
          {visibleReservations.map((reservation, index) => (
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
    </>
  );

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={isWideWeb ? styles.contentWide : styles.contentNarrow}>
        {isWideWeb ? (
          <View style={styles.wideCols}>
            <View style={styles.wideMain}>{listSection}</View>
            <View style={styles.wideSide}>
              <ReservationCalendar reservations={reservations} selectedDate={dayFilter} onSelectDate={handleCalendarSelect} />
            </View>
          </View>
        ) : (
          <>
            {listSection}
            <ReservationCalendar reservations={reservations} selectedDate={dayFilter} onSelectDate={handleCalendarSelect} />
          </>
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
    width: "100%",
    maxWidth: 1020,
    alignSelf: "center",
  },
  wideCols: {
    flexDirection: "row",
    gap: 22,
    alignItems: "flex-start",
  },
  wideMain: {
    flex: 1.4,
    gap: 16,
    minWidth: 0,
  },
  wideSide: {
    width: 320,
    ...(Platform.OS === "web" ? ({ position: "sticky", top: 24 } as object) : null),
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
    fontFamily: titleFont("extrabold"),
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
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
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  caption: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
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
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  dateValue: {
    fontSize: 15,
    fontFamily: monoFont("semibold"),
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
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  reminderSubtitle: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  dayFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  dayFilterText: {
    fontSize: 12.5,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  dayFilterClear: {
    fontSize: 12.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.link,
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
    fontFamily: bodyFont("medium"),
    color: ticketColors.pageTitleMuted,
  },
});

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: ticketColors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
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
    fontFamily: monoFont("semibold"),
    color: ticketColors.textMuted,
  },
  info: {
    flex: 1,
    gap: 6,
    minWidth: 0,
  },
  infoTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  model: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
    flexShrink: 1,
  },
  dateBadge: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  dateBadgeText: {
    fontSize: 10,
    fontFamily: monoFont("semibold"),
    letterSpacing: 0.5,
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

const CELL_GAP = 4;

const calendarStyles = StyleSheet.create({
  card: {
    backgroundColor: ticketColors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 18,
    gap: 4,
    ...cardShadow,
  },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  monthLabel: {
    fontSize: 15,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  hint: {
    fontSize: 10,
    fontFamily: monoFont("medium"),
    letterSpacing: 1,
    color: ticketColors.textFaint,
    marginBottom: 10,
  },
  weekdayRow: {
    flexDirection: "row",
  },
  weekdayLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontFamily: monoFont("medium"),
    color: ticketColors.textFaint,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cellSlot: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    padding: CELL_GAP / 2,
  },
  cell: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    gap: 2,
  },
  cellToday: {
    borderWidth: 1.5,
    borderColor: ticketColors.motoAccentEnd,
  },
  cellHas: {
    backgroundColor: ticketColors.accentMuted,
  },
  cellSelected: {
    backgroundColor: ticketColors.accent,
    shadowColor: "#FF8A3D",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 4,
  },
  cellPast: {
    opacity: 0.35,
  },
  cellLabel: {
    fontSize: 13,
    fontFamily: monoFont("medium"),
    color: ticketColors.textPrimary,
  },
  cellLabelPast: {
    color: ticketColors.textFaint,
  },
  cellLabelSelected: {
    color: ticketColors.accentText,
    fontFamily: monoFont("semibold"),
  },
  cellDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: ticketColors.accentAlt,
  },
  cellDotSelected: {
    backgroundColor: ticketColors.accentText,
  },
});
