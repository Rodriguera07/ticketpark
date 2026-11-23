import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { VehicleType } from "@/domain/entities/Ticket";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { FONT_WEIGHTS } from "@/presentation/theme/fonts";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { TicketVehicleTypeSelector } from "@/presentation/components/ticket/TicketVehicleTypeSelector";
import { HERO_GRADIENT } from "@/presentation/components/dashboard/DashboardHero";
import { useTickets } from "@/presentation/contexts/TicketsContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useResponsiveLayout } from "@/presentation/contexts/ResponsiveLayoutContext";
import { showAlert } from "@/shared/utils/alert";
import { isValidPlate, maskPlateInput } from "@/shared/utils/formatters";

const CONTENT_MAX_WIDTH = 560;

export function EntradaScreen() {
  const { tickets, registerEntry, printEntryReceipt, registering } = useTickets();
  const { config } = useParkingConfig();
  const { isWideWeb } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Maquininha Cielo Smart / celular pequeno: hero e espaçamentos enxutos.
  const compact = height < 700 || width < 340;

  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [spot, setSpot] = useState("");
  const [plateFocused, setPlateFocused] = useState(false);

  const plateIsValid = isValidPlate(plate);
  const plateHasInput = plate.length > 0;
  const freeSpots = Math.max(0, config.totalSpots - tickets.length);

  const handleRegister = async () => {
    let ticket;
    try {
      ticket = await registerEntry({
        plate,
        vehicleModel: model.trim() || undefined,
        vehicleType,
        spot: spot.trim() || undefined,
      });
    } catch (error) {
      showAlert("Não foi possível registrar a entrada", error instanceof Error ? error.message : "Tente novamente.");
      return;
    }

    const printResult = await printEntryReceipt(ticket);
    if (!printResult.success) {
      showAlert("Comprovante", printResult.message);
    }

    setVehicleType("car");
    setPlate("");
    setModel("");
    setSpot("");
  };

  const hero = (
    <LinearGradient
      colors={HERO_GRADIENT}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.hero,
        isWideWeb ? styles.heroWide : { paddingTop: insets.top + (compact ? 12 : 20) },
        compact && styles.heroCompact,
      ]}
    >
      <View style={styles.heroTextGroup}>
        <Text style={styles.eyebrow}>NOVA ENTRADA</Text>
        <Text style={[styles.heroTitle, compact && styles.heroTitleCompact]}>Registrar veículo</Text>
        {!compact && <Text style={styles.heroSubtitle}>Informe a placa e imprima o comprovante na hora.</Text>}
      </View>

      <View style={styles.chipRow}>
        <View style={styles.chip}>
          <Ionicons name="checkmark-done-outline" size={15} color="rgba(255,255,255,0.85)" />
          <Text style={styles.chipValue}>{freeSpots}</Text>
          <Text style={styles.chipLabel}>vagas livres</Text>
        </View>
        <View style={styles.chip}>
          <Ionicons name="car-outline" size={15} color="rgba(255,255,255,0.85)" />
          <Text style={styles.chipValue}>{tickets.length}</Text>
          <Text style={styles.chipLabel}>no pátio</Text>
        </View>
      </View>
    </LinearGradient>
  );

  const form = (
    <View style={[styles.sheet, compact && styles.sheetCompact]}>
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Tipo de veículo</Text>
        <TicketVehicleTypeSelector value={vehicleType} onChange={setVehicleType} compact={compact} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Placa</Text>
        <View
          style={[
            styles.plate,
            plateFocused && styles.plateFocused,
            plateHasInput && !plateIsValid && styles.plateInvalid,
            plateIsValid && styles.plateValid,
          ]}
        >
          <View style={styles.plateStrip}>
            <Text style={styles.plateStripText}>BRASIL</Text>
          </View>
          <View style={styles.plateBody}>
            <TextInput
              value={plate}
              onChangeText={(text) => setPlate(maskPlateInput(text))}
              placeholder="ABC1D23"
              placeholderTextColor="#B8BECF"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
              returnKeyType="done"
              onFocus={() => setPlateFocused(true)}
              onBlur={() => setPlateFocused(false)}
              style={[styles.plateInput, compact && styles.plateInputCompact]}
              accessibilityLabel="Placa do veículo"
            />
            {plateIsValid && (
              <View style={styles.plateOk}>
                <Ionicons name="checkmark" size={14} color={ticketColors.accentText} />
              </View>
            )}
          </View>
        </View>
        <Text style={[styles.plateHint, plateHasInput && !plateIsValid && styles.plateHintError]}>
          {plateHasInput && !plateIsValid ? "Placa incompleta ou inválida." : "Aceita Mercosul (ABC1D23) e padrão antigo (ABC-1234)."}
        </Text>
      </View>

      <TicketTextField
        label="Modelo (opcional)"
        icon="pricetag-outline"
        value={model}
        onChangeText={setModel}
        placeholder="Ex: Fiat Argo"
      />

      <TicketTextField
        label="Vaga (opcional)"
        icon="location-outline"
        value={spot}
        onChangeText={setSpot}
        placeholder="A-12"
      />

      <TicketButton
        label="Registrar entrada e imprimir"
        icon="print-outline"
        onPress={handleRegister}
        disabled={!plateIsValid}
        loading={registering}
      />

      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={15} color={ticketColors.textFaint} />
        <Text style={styles.noteText}>O comprovante é impresso automaticamente após o registro.</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={isWideWeb ? ["top"] : []}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {isWideWeb ? (
            <View style={styles.wideColumn}>
              {hero}
              <View style={styles.wideSheetWrap}>{form}</View>
            </View>
          ) : (
            <>
              {hero}
              <View style={styles.mobileSheetWrap}>{form}</View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: ticketColors.pageBackground },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: 32 },
  wideColumn: { width: "100%", maxWidth: CONTENT_MAX_WIDTH + 80, alignSelf: "center", padding: 28, gap: 0 },
  wideSheetWrap: { marginTop: -28, paddingHorizontal: 16 },
  mobileSheetWrap: { marginTop: -24, paddingHorizontal: 16, width: "100%", maxWidth: CONTENT_MAX_WIDTH, alignSelf: "center" },

  // Hero
  hero: {
    paddingHorizontal: 22,
    paddingBottom: 52,
    gap: 16,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  heroWide: { paddingTop: 32, borderRadius: 28, paddingHorizontal: 32 },
  heroCompact: { paddingHorizontal: 16, paddingBottom: 40, gap: 10 },
  heroTextGroup: { gap: 4 },
  eyebrow: { fontSize: 11, letterSpacing: 2, color: "rgba(255,255,255,0.7)", fontFamily: FONT_WEIGHTS.bold },
  heroTitle: { fontSize: 30, color: "#FFFFFF", letterSpacing: -0.5, fontFamily: FONT_WEIGHTS.extrabold },
  heroTitleCompact: { fontSize: 24 },
  heroSubtitle: { fontSize: 14, color: "rgba(255,255,255,0.8)", fontFamily: FONT_WEIGHTS.medium },
  chipRow: { flexDirection: "row", gap: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  chipValue: { fontSize: 14, color: "#FFFFFF", fontFamily: FONT_WEIGHTS.extrabold },
  chipLabel: { fontSize: 12, color: "rgba(255,255,255,0.78)", fontFamily: FONT_WEIGHTS.semibold },

  // Folha do formulário
  sheet: {
    backgroundColor: ticketColors.card,
    borderRadius: 28,
    padding: 22,
    gap: 18,
    shadowColor: "#141A3C",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.1,
    shadowRadius: 32,
    elevation: 8,
  },
  sheetCompact: { padding: 14, gap: 12, borderRadius: 22 },
  section: { gap: 8 },
  sectionLabel: { fontSize: 13, color: ticketColors.textPrimary, fontFamily: FONT_WEIGHTS.bold },

  // Placa estilo Mercosul
  plate: {
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 2.5,
    borderColor: "#1B2236",
    backgroundColor: "#FFFFFF",
    flexDirection: "column",
  },
  plateFocused: { borderColor: ticketColors.accent },
  plateInvalid: { borderColor: ticketColors.danger },
  plateValid: { borderColor: ticketColors.green },
  plateStrip: { backgroundColor: "#1F3FBF", alignItems: "center", paddingVertical: 3 },
  plateStripText: { fontSize: 10, letterSpacing: 4, color: "#FFFFFF", fontFamily: FONT_WEIGHTS.bold },
  plateBody: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  plateInput: {
    flex: 1,
    height: 68,
    textAlign: "center",
    fontSize: 36,
    letterSpacing: 5,
    color: "#1B2236",
    fontFamily: FONT_WEIGHTS.extrabold,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null),
  },
  plateInputCompact: { height: 54, fontSize: 28, letterSpacing: 3 },
  plateOk: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: ticketColors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  plateHint: { fontSize: 12, color: ticketColors.textFaint, fontFamily: FONT_WEIGHTS.medium },
  plateHintError: { color: ticketColors.danger, fontFamily: FONT_WEIGHTS.semibold },

  note: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  noteText: { fontSize: 12, color: ticketColors.textFaint, fontFamily: FONT_WEIGHTS.medium },
});
