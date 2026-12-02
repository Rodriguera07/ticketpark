import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { VehicleType } from "@/domain/entities/Ticket";
import { BillingMode } from "@/domain/entities/ParkingConfig";
import { FORM_MAX_WIDTH, ticketColors } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketSegmentedControl } from "@/presentation/components/ticket/TicketSegmentedControl";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { TicketVehicleTypeSelector } from "@/presentation/components/ticket/TicketVehicleTypeSelector";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useToast } from "@/presentation/contexts/ToastContext";
import { showAlert } from "@/shared/utils/alert";
import { isValidPlate, maskPlateInput } from "@/shared/utils/formatters";
import { fontFamily } from "@/presentation/theme/fonts";

export function EntradaScreen() {
  const { registerEntry, printEntryReceipt, registering } = useTickets();
  const { config } = useParkingConfig();
  const { showToast } = useToast();
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  // Parte do padrão configurado em Ajustes, mas pode ser trocado por veículo
  // — permite atender um carro "por hora" e outro "por período" no mesmo pátio.
  const [billingMode, setBillingMode] = useState<BillingMode>(config.billingMode);
  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [spot, setSpot] = useState("");

  const plateRef = useRef<TextInput>(null);
  const modelRef = useRef<TextInput>(null);
  const spotRef = useRef<TextInput>(null);

  const plateIsValid = isValidPlate(plate);

  const handleRegister = async () => {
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
            disabled={!plateIsValid}
            loading={registering}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </PageBackground>
  );
}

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
  field: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
});
