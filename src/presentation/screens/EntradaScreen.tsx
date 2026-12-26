import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Ticket, VehicleType } from "@/domain/entities/Ticket";
import { BillingMode } from "@/domain/entities/ParkingConfig";
import { FORM_MAX_WIDTH, ticketColors } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketSegmentedControl } from "@/presentation/components/ticket/TicketSegmentedControl";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { TicketVehicleTypeSelector } from "@/presentation/components/ticket/TicketVehicleTypeSelector";
import { ThermalReceipt } from "@/presentation/components/ui/ThermalReceipt";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useToast } from "@/presentation/contexts/ToastContext";
import { showAlert } from "@/shared/utils/alert";
import { formatPlate, formatTime, isValidPlate, maskPlateInput, vehicleTypeLabel } from "@/shared/utils/formatters";
import { fontFamily, monoFont } from "@/presentation/theme/fonts";
import { CURRENCY_FORMATTER } from "@/shared/constants/app";

interface LastEntry {
  ticket: Ticket;
  rate: number;
}

export function EntradaScreen() {
  const { registerEntry, printEntryReceipt, registering, tickets } = useTickets();
  const { config, ready: configReady } = useParkingConfig();
  const { showToast } = useToast();
  const { width: windowWidth } = useWindowDimensions();
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  // Parte do padrão configurado em Ajustes, mas pode ser trocado por veículo
  // — permite atender um carro "por hora" e outro "por período" no mesmo pátio.
  const [billingMode, setBillingMode] = useState<BillingMode>(config.billingMode);
  // Acompanha o padrão quando ele carrega/muda (a aba fica montada); não corre
  // risco de desfazer a escolha do operador, só roda quando o padrão muda.
  useEffect(() => {
    setBillingMode(config.billingMode);
  }, [config.billingMode]);
  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [spot, setSpot] = useState("");
  // Último comprovante registrado — fica visível na tela (não só no toast,
  // que some sozinho) até a próxima entrada, exatamente pra dúvida de "foi
  // por hora ou por período?" não depender de reimprimir pra conferir.
  const [lastEntry, setLastEntry] = useState<LastEntry | null>(null);

  const plateRef = useRef<TextInput>(null);
  const modelRef = useRef<TextInput>(null);
  const spotRef = useRef<TextInput>(null);

  const plateIsValid = isValidPlate(plate);
  // 0 = capacidade não configurada (ver ParkingConfig.ts) — nesse caso nunca
  // bloqueia. Sem essa checagem, o Dashboard mostrava "0 vagas livres" com o
  // anel de ocupação em 100%, mas a Entrada continuava aceitando veículos
  // indefinidamente — o limite configurado era só decorativo.
  const isFull = config.totalSpots > 0 && tickets.length >= config.totalSpots;

  const handleRegister = async () => {
    if (!configReady) {
      // Sem as tarifas reais, o comprovante sairia com o preço padrão.
      showToast("Carregando as tarifas do pátio. Tente de novo em instantes.", "error");
      return;
    }
    let ticket;
    try {
      ticket = await registerEntry({
        plate,
        vehicleModel: model.trim() || undefined,
        vehicleType,
        spot: spot.trim() || undefined,
        billingMode,
      });
    } catch (error) {
      showAlert("Não foi possível registrar a entrada", error instanceof Error ? error.message : "Tente novamente.");
      return;
    }

    // Confirmação imediata na tela com o modo de cobrança escolhido e a tarifa
    // base aplicada — antes só aparecia (se aparecia) no comprovante impresso,
    // e o operador não tinha como confirmar na hora se tinha ficado "por hora"
    // ou "por período" sem imprimir de novo.
    const appliedRate =
      ticket.billingMode === "period"
        ? ticket.vehicleType === "car"
          ? config.carPeriodRate
          : config.motorcyclePeriodRate
        : ticket.vehicleType === "car"
          ? config.carRate
          : config.motorcycleRate;
    showToast(
      `Entrada registrada: ${formatPlate(ticket.plate)} · ${ticket.billingMode === "period" ? "Por Período" : "Por Hora"} · ${CURRENCY_FORMATTER.format(appliedRate)}`,
      "success"
    );
    setLastEntry({ ticket, rate: appliedRate });

    // Libera o operador pra registrar o próximo veículo na hora — a impressão
    // (impressora térmica ou diálogo web) roda em segundo plano e só interrompe
    // o fluxo se falhar de verdade.
    printEntryReceipt(ticket)
      .then((result) => {
        if (!result.success) {
          showToast(result.message, "error");
        }
      })
      .catch(() => {
        showToast("Não foi possível imprimir o comprovante desta entrada.", "error");
      });

    setVehicleType("car");
    setBillingMode(config.billingMode);
    setPlate("");
    setModel("");
    setSpot("");
    plateRef.current?.focus();
  };

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Nova entrada</Text>
          <Text style={styles.subtitle}>Registre a entrada de um veículo e imprima o comprovante</Text>

          {isFull && (
            <View style={styles.fullBanner}>
              <Ionicons name="warning-outline" size={16} color={ticketColors.danger} />
              <Text style={styles.fullBannerText}>
                Pátio sem vagas livres ({tickets.length}/{config.totalSpots}). Dê saída em algum veículo antes de
                registrar uma nova entrada.
              </Text>
            </View>
          )}

          {lastEntry && (
            <EntryReceiptPreview
              entry={lastEntry}
              width={Math.min(windowWidth - 64, FORM_MAX_WIDTH - 64, 340)}
              onDismiss={() => setLastEntry(null)}
            />
          )}

          <TicketFormCard>
            <View style={styles.field}>
              <Text style={styles.sectionLabel}>Tipo de Veículo</Text>
              <TicketVehicleTypeSelector value={vehicleType} onChange={setVehicleType} />
            </View>

            <View style={styles.field}>
              <Text style={styles.sectionLabel}>Cobrança</Text>
              <TicketSegmentedControl
                value={billingMode}
                onChange={setBillingMode}
                options={[
                  { value: "hourly", label: "Por Hora", icon: "time-outline" },
                  { value: "period", label: "Por Período", icon: "calendar-outline" },
                ]}
              />
            </View>

            <TicketTextField
              ref={plateRef}
              label="Placa"
              icon="car-sport-outline"
              value={plate}
              onChangeText={(text) => setPlate(maskPlateInput(text))}
              placeholder="ABC1D23 ou ABC-1234"
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={() => modelRef.current?.focus()}
              blurOnSubmit={false}
            />

            <TicketTextField
              ref={modelRef}
              label="Modelo"
              icon="pricetag-outline"
              value={model}
              onChangeText={setModel}
              placeholder="Ex: Fiat Argo"
              returnKeyType="next"
              onSubmitEditing={() => spotRef.current?.focus()}
              blurOnSubmit={false}
            />

            <TicketTextField
              ref={spotRef}
              label="Vaga (opcional)"
              icon="location-outline"
              value={spot}
              onChangeText={setSpot}
              placeholder="A-12"
              returnKeyType="done"
              onSubmitEditing={() => {
                if (plateIsValid) handleRegister();
              }}
            />
          </TicketFormCard>

          <TicketButton
            label="Registrar Entrada e Imprimir"
            icon="print-outline"
            onPress={handleRegister}
            disabled={!plateIsValid || isFull}
            loading={registering}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </PageBackground>
  );
}

/** Comprovante da última entrada registrada, visível até a próxima — mostra
 * claramente se ficou "Por Hora" ou "Por Período" e a tarifa aplicada. */
function EntryReceiptPreview({ entry, width, onDismiss }: { entry: LastEntry; width: number; onDismiss: () => void }) {
  const { ticket, rate } = entry;
  const isPeriod = ticket.billingMode === "period";

  return (
    <View style={receiptStyles.wrap}>
      <ThermalReceipt width={width} height={226}>
        <View style={receiptStyles.content}>
          <View style={receiptStyles.headerRow}>
            <Text style={receiptStyles.eyebrow}>COMPROVANTE DE ENTRADA</Text>
            <Pressable onPress={onDismiss} hitSlop={8}>
              <Ionicons name="close" size={16} color="#8792A8" />
            </Pressable>
          </View>

          <Text style={receiptStyles.plate}>{formatPlate(ticket.plate)}</Text>
          {ticket.vehicleModel ? <Text style={receiptStyles.model}>{ticket.vehicleModel}</Text> : null}

          <View style={receiptStyles.divider} />

          <View style={receiptStyles.row}>
            <Text style={receiptStyles.rowLabel}>Vaga</Text>
            <Text style={receiptStyles.rowValue}>{ticket.spot || "—"}</Text>
          </View>
          <View style={receiptStyles.row}>
            <Text style={receiptStyles.rowLabel}>Tipo</Text>
            <Text style={receiptStyles.rowValue}>{vehicleTypeLabel(ticket.vehicleType)}</Text>
          </View>
          <View style={receiptStyles.row}>
            <Text style={receiptStyles.rowLabel}>Entrada</Text>
            <Text style={receiptStyles.rowValue}>{formatTime(ticket.entryTime)}</Text>
          </View>

          <View style={receiptStyles.divider} />

          <View style={receiptStyles.highlightRow}>
            <Text style={receiptStyles.highlightLabel}>{isPeriod ? "Por Período" : "Por Hora"}</Text>
            <Text style={receiptStyles.highlightValue}>{CURRENCY_FORMATTER.format(rate)}</Text>
          </View>
        </View>
      </ThermalReceipt>
    </View>
  );
}

const receiptStyles = StyleSheet.create({
  wrap: {
    alignItems: "center",
  },
  content: {
    flex: 1,
    paddingTop: 14,
    paddingHorizontal: 16,
    gap: 6,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1,
    color: "#8792A8",
  },
  plate: {
    fontSize: 20,
    fontFamily: monoFont("semibold"),
    color: "#0B0F17",
    letterSpacing: 1,
    marginTop: 2,
  },
  model: {
    fontSize: 12,
    fontFamily: fontFamily("medium"),
    color: "#4A5568",
  },
  divider: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: "#D8DEE9",
    marginVertical: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  rowLabel: {
    fontSize: 12,
    fontFamily: fontFamily("medium"),
    color: "#7A869A",
  },
  rowValue: {
    fontSize: 12,
    fontFamily: monoFont("medium"),
    color: "#0B0F17",
  },
  highlightRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF3E0",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  highlightLabel: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: "#B45309",
  },
  highlightValue: {
    fontSize: 16,
    fontFamily: monoFont("semibold"),
    color: "#B45309",
  },
});

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 16,
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  title: {
    fontSize: 28,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: fontFamily("medium"),
    color: ticketColors.pageTitleMuted,
    marginTop: -8,
  },
  fullBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: ticketColors.dangerBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ticketColors.danger,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  fullBannerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.danger,
  },
  field: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
});
