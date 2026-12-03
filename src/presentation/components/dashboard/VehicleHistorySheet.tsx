import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Ticket } from "@/domain/entities/Ticket";
import { calculateTicketAmount } from "@/domain/entities/PricingCalculator";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";
import { PlateBadge } from "@/presentation/components/ui/PlateBadge";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";
import { formatDateTime, formatDurationMinutes, formatElapsed, formatTime } from "@/shared/utils/formatters";

interface VehicleHistorySheetProps {
  visible: boolean;
  ticket: Ticket | null;
  onClose: () => void;
  onReserve: (ticket: Ticket) => void;
}

type ClosedTicket = Ticket & { exitTime: string };

function normalizeForCompare(plate: string): string {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function billingModeLabel(mode: Ticket["billingMode"]): string {
  return mode === "period" ? "Por Período" : "Por Hora";
}

/**
 * Aberto ao tocar no bilhete de um veículo no pátio — não existe endpoint
 * de "histórico por placa" no servidor (ver GetTicketHistoryUseCase), então
 * busca TODO o histórico de saídas da conta e filtra pela placa aqui mesmo,
 * no mesmo padrão já usado em HistoricoScreen.
 */
export function VehicleHistorySheet({ visible, ticket: activeTicket, onClose, onReserve }: VehicleHistorySheetProps) {
  const { getTicketHistory } = useTickets();
  const { config } = useParkingConfig();
  const [loading, setLoading] = useState(false);
  const [pastVisits, setPastVisits] = useState<ClosedTicket[]>([]);
  // Mantém o último ticket visto mesmo depois que o pai zera a prop (ao
  // fechar) — sem isso o conteúdo sumia instantaneamente junto com o `visible`
  // virando false, cortando a animação de fade-out do Modal no meio.
  const [displayTicket, setDisplayTicket] = useState<Ticket | null>(null);
  useEffect(() => {
    if (activeTicket) setDisplayTicket(activeTicket);
  }, [activeTicket]);

  useEffect(() => {
    if (!visible || !activeTicket) return;
    let cancelled = false;
    const targetPlate = normalizeForCompare(activeTicket.plate);

    setLoading(true);
    getTicketHistory()
      .then((history) => {
        if (cancelled) return;
        const matches = history
          .filter((item): item is ClosedTicket => normalizeForCompare(item.plate) === targetPlate && item.exitTime != null)
          .sort((a, b) => new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime());
        setPastVisits(matches);
      })
      .catch(() => {
        if (!cancelled) setPastVisits([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, activeTicket, getTicketHistory]);

  if (!displayTicket) return null;
  const ticket = displayTicket;

  const isCar = ticket.vehicleType === "car";
  const lastVisit = pastVisits[0] ?? null;
  // +1 pra contar a visita atual (em andamento, ainda sem exitTime — por isso
  // não entra no `pastVisits`, que só tem visitas já encerradas).
  const totalVisits = pastVisits.length + 1;

  const currentEstimate = calculateTicketAmount(
    config,
    ticket.vehicleType,
    ticket.entryTime,
    new Date().toISOString(),
    ticket.billingMode ?? undefined
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.panel} onPress={() => {}}>
          <View style={styles.header}>
            <PlateBadge plate={ticket.plate} />
            <View style={styles.headerTextGroup}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {ticket.vehicleModel || (isCar ? "Carro" : "Moto")}
              </Text>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                Vaga {ticket.spot ?? "—"} · entrou às {formatTime(ticket.entryTime)} · há {formatElapsed(ticket.entryTime)}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={ticketColors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{totalVisits}</Text>
              <Text style={styles.statLabel}>Visita{totalVisits === 1 ? "" : "s"} no total</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statValue} numberOfLines={1}>
                {lastVisit ? formatDateTime(lastVisit.exitTime) : "Primeira vez"}
              </Text>
              <Text style={styles.statLabel}>{lastVisit ? "Última visita anterior" : "Nenhuma visita anterior"}</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{CURRENCY_FORMATTER.format(currentEstimate.totalAmount)}</Text>
              <Text style={styles.statLabel}>Em aberto agora · {billingModeLabel(ticket.billingMode)}</Text>
            </View>
          </View>

          <Text style={styles.sectionLabel}>Histórico de visitas</Text>
          {loading ? (
            <ActivityIndicator color={ticketColors.accent} style={styles.loadingSpinner} />
          ) : pastVisits.length === 0 ? (
            <Text style={styles.emptyText}>Esta é a primeira vez que esse veículo estaciona aqui.</Text>
          ) : (
            <ScrollView style={styles.historyList} showsVerticalScrollIndicator={false}>
              {pastVisits.slice(0, 10).map((visit) => (
                <View key={visit.id} style={styles.historyRow}>
                  <View style={styles.historyRowTextGroup}>
                    <Text style={styles.historyDate}>{formatDateTime(visit.entryTime)}</Text>
                    <Text style={styles.historyMeta}>
                      {formatDurationMinutes(
                        Math.round((new Date(visit.exitTime).getTime() - new Date(visit.entryTime).getTime()) / 60000)
                      )}{" "}
                      · {billingModeLabel(visit.billingMode)}
                    </Text>
                  </View>
                  <Text style={styles.historyAmount}>{CURRENCY_FORMATTER.format(visit.amount ?? 0)}</Text>
                </View>
              ))}
            </ScrollView>
          )}

          <View style={styles.actions}>
            <Pressable style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]} onPress={onClose}>
              <Text style={styles.secondaryButtonLabel}>Fechar</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
              onPress={() => onReserve(ticket)}
            >
              <Ionicons name="calendar-outline" size={16} color={ticketColors.accentText} />
              <Text style={styles.primaryButtonLabel}>Reservar para este veículo</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  panel: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "86%",
    backgroundColor: ticketColors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 22,
    gap: 16,
    ...cardShadow,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerTextGroup: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statCell: {
    flex: 1,
    minWidth: 0,
    backgroundColor: ticketColors.cardAlt,
    borderRadius: radius.md,
    padding: 10,
    gap: 3,
  },
  statValue: {
    fontSize: 14,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  statLabel: {
    fontSize: 10.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
    marginTop: -4,
  },
  loadingSpinner: {
    marginVertical: 20,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  historyList: {
    maxHeight: 260,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: ticketColors.line,
  },
  historyRowTextGroup: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  historyDate: {
    fontSize: 13,
    fontFamily: monoFont("medium"),
    color: ticketColors.textPrimary,
  },
  historyMeta: {
    fontSize: 11,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  historyAmount: {
    fontSize: 13,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textPrimary,
  },
  // Empilhados (não lado a lado) — "Reservar para este veículo" é comprido
  // demais pra caber ao lado de "Fechar" numa tela estreita sem quebrar
  // linha; com os dois flex:1/flex:2 competindo por espaço, o texto
  // quebrava em 2 linhas e o ícone (de 1 linha só) ficava centralizado
  // contra o bloco inteiro — nem alinhado com a 1ª linha, nem com a 2ª.
  // Em largura cheia o texto sempre cabe numa linha só.
  actions: {
    flexDirection: "column",
    gap: 10,
  },
  secondaryButton: {
    minHeight: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  secondaryButtonLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: ticketColors.accent,
  },
  primaryButtonLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
