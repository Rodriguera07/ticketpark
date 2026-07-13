import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MONTHLY_PLAN_PRICE } from "@/domain/entities/Subscription";
import { AdditionalChargeUnit, BillingMode } from "@/domain/entities/ParkingConfig";
import { FORM_MAX_WIDTH, ticketColors } from "@/presentation/theme/ticketPalette";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { TicketSegmentedControl } from "@/presentation/components/ticket/TicketSegmentedControl";
import { useTrial } from "@/presentation/contexts/TrialContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { APP_NAME, CURRENCY_FORMATTER, SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY } from "@/shared/constants/app";
import { formatCurrencyInput, maskCnpj, parseCurrencyInput, sanitizeCurrencyInput } from "@/shared/utils/formatters";
import { showAlert } from "@/shared/utils/alert";
import { openSupportEmail, openSupportWhatsApp } from "@/shared/utils/support";

const PERIOD_PRESETS: { label: string; minutes: number }[] = [
  { label: "Turno 6h", minutes: 360 },
  { label: "Turno 12h", minutes: 720 },
  { label: "Diária 24h", minutes: 1440 },
];

function sanitizeMinutesInput(text: string): string {
  return text.replace(/\D/g, "").slice(0, 5);
}

export function AjustesScreen() {
  const { trialStatus, daysRemaining } = useTrial();
  const { config, saving, updateConfig } = useParkingConfig();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    showAlert("Sair da conta", "Deseja realmente sair?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: () => logout() },
    ]);
  };

  const subscription = trialStatus?.subscription;
  const isActive = subscription?.isActive ?? false;

  const [name, setName] = useState(config.name);
  const [cnpj, setCnpj] = useState(config.cnpj);
  const [billingMode, setBillingMode] = useState<BillingMode>(config.billingMode);
  const [carRate, setCarRate] = useState(formatCurrencyInput(config.carRate));
  const [motorcycleRate, setMotorcycleRate] = useState(formatCurrencyInput(config.motorcycleRate));
  const [periodDurationMinutes, setPeriodDurationMinutes] = useState(String(config.periodDurationMinutes));
  const [toleranceMinutes, setToleranceMinutes] = useState(String(config.toleranceMinutes));
  const [carAdditionalRate, setCarAdditionalRate] = useState(formatCurrencyInput(config.carAdditionalRate));
  const [motorcycleAdditionalRate, setMotorcycleAdditionalRate] = useState(
    formatCurrencyInput(config.motorcycleAdditionalRate)
  );
  const [additionalChargeUnit, setAdditionalChargeUnit] = useState<AdditionalChargeUnit>(config.additionalChargeUnit);
  const [footerMessage, setFooterMessage] = useState(config.footerMessage);

  useEffect(() => {
    setName(config.name);
    setCnpj(config.cnpj);
    setBillingMode(config.billingMode);
    setCarRate(formatCurrencyInput(config.carRate));
    setMotorcycleRate(formatCurrencyInput(config.motorcycleRate));
    setPeriodDurationMinutes(String(config.periodDurationMinutes));
    setToleranceMinutes(String(config.toleranceMinutes));
    setCarAdditionalRate(formatCurrencyInput(config.carAdditionalRate));
    setMotorcycleAdditionalRate(formatCurrencyInput(config.motorcycleAdditionalRate));
    setAdditionalChargeUnit(config.additionalChargeUnit);
    setFooterMessage(config.footerMessage);
  }, [config]);

  const handleSave = async () => {
    await updateConfig({
      name: name.trim() || config.name,
      cnpj,
      billingMode,
      carRate: parseCurrencyInput(carRate),
      motorcycleRate: parseCurrencyInput(motorcycleRate),
      periodDurationMinutes: parseInt(periodDurationMinutes, 10) || config.periodDurationMinutes,
      toleranceMinutes: parseInt(toleranceMinutes, 10) || 0,
      carAdditionalRate: parseCurrencyInput(carAdditionalRate),
      motorcycleAdditionalRate: parseCurrencyInput(motorcycleAdditionalRate),
      additionalChargeUnit,
      footerMessage: footerMessage.trim() || config.footerMessage,
    });
    showAlert("Configurações salvas", "Os dados do estacionamento foram atualizados.");
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Ajustes</Text>

          <TicketFormCard>
            <View style={styles.statusHeader}>
              <Ionicons
                name={isActive ? "checkmark-circle" : "alert-circle-outline"}
                size={22}
                color={isActive ? "#2E8B57" : ticketColors.accent}
              />
              <View style={styles.statusTextGroup}>
                <Text style={styles.sectionLabel}>{isActive ? "Plano Ativo" : "Teste Gratuito"}</Text>
                <Text style={styles.caption}>
                  {isActive
                    ? subscription?.expiresAt
                      ? `Próxima renovação em ${new Date(subscription.expiresAt).toLocaleDateString("pt-BR")}`
                      : "Assinatura mensal em dia"
                    : `${daysRemaining} dia(s) restante(s) no período gratuito`}
                </Text>
              </View>
            </View>

            {!isActive && (
              <>
                <Text style={styles.body}>
                  Assine o plano mensal para continuar usando o {APP_NAME} sem interrupções.
                </Text>
                <TicketButton
                  label={`Assinar por ${CURRENCY_FORMATTER.format(MONTHLY_PLAN_PRICE)}/mês`}
                  onPress={() => router.push("/checkout")}
                />
              </>
            )}
          </TicketFormCard>

          <TicketFormCard>
            <Text style={styles.sectionLabel}>Dados da Empresa</Text>
            <TicketTextField
              label="Nome do Estacionamento"
              icon="business-outline"
              value={name}
              onChangeText={setName}
              placeholder="Go Ticket Park Estacionamento"
            />
            <TicketTextField
              label="CNPJ"
              icon="document-text-outline"
              value={cnpj}
              onChangeText={(text) => setCnpj(maskCnpj(text))}
              placeholder="00.000.000/0000-00"
              keyboardType="number-pad"
            />
          </TicketFormCard>

          <TicketFormCard>
            <Text style={styles.sectionLabel}>Modelo de Cobrança</Text>
            <Text style={styles.caption}>Escolha como o {APP_NAME} calcula o valor de cada veículo.</Text>

            <TicketSegmentedControl
              value={billingMode}
              onChange={setBillingMode}
              options={[
                { value: "hourly", label: "Por Hora", icon: "time-outline" },
                { value: "period", label: "Por Período", icon: "calendar-outline" },
              ]}
            />

            {billingMode === "period" && (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Duração do período</Text>
                <View style={styles.chipsRow}>
                  {PERIOD_PRESETS.map((preset) => {
                    const isActive = periodDurationMinutes === String(preset.minutes);
                    return (
                      <Pressable
                        key={preset.label}
                        onPress={() => setPeriodDurationMinutes(String(preset.minutes))}
                        style={[styles.chip, isActive && styles.chipActive]}
                      >
                        <Text style={[styles.chipLabel, isActive && styles.chipLabelActive]}>{preset.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TicketTextField
                  label="Ou personalize (minutos)"
                  icon="hourglass-outline"
                  value={periodDurationMinutes}
                  onChangeText={(text) => setPeriodDurationMinutes(sanitizeMinutesInput(text))}
                  placeholder="1440"
                  keyboardType="number-pad"
                />
              </View>
            )}

            <View style={styles.rateRow}>
              <View style={styles.rateField}>
                <TicketTextField
                  label={billingMode === "hourly" ? "Carro — 1ª hora" : "Carro — período"}
                  icon="car-outline"
                  prefix="R$"
                  value={carRate}
                  onChangeText={(text) => setCarRate(sanitizeCurrencyInput(text))}
                  placeholder="70,00"
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.rateField}>
                <TicketTextField
                  label={billingMode === "hourly" ? "Moto — 1ª hora" : "Moto — período"}
                  icon="bicycle-outline"
                  prefix="R$"
                  value={motorcycleRate}
                  onChangeText={(text) => setMotorcycleRate(sanitizeCurrencyInput(text))}
                  placeholder="40,00"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            <TicketTextField
              label="Tempo de tolerância (minutos)"
              icon="timer-outline"
              value={toleranceMinutes}
              onChangeText={(text) => setToleranceMinutes(sanitizeMinutesInput(text))}
              placeholder="15"
              keyboardType="number-pad"
            />
            <Text style={styles.caption}>
              Minutos após o fim da {billingMode === "hourly" ? "1ª hora" : "período"} antes de começar a cobrar o excedente.
            </Text>
          </TicketFormCard>

          <TicketFormCard>
            <Text style={styles.sectionLabel}>Valor Adicional (excedente)</Text>
            <Text style={styles.caption}>
              Cobrado quando a permanência passa da base + tolerância, por hora/fração ou por minuto.
            </Text>

            <TicketSegmentedControl
              value={additionalChargeUnit}
              onChange={setAdditionalChargeUnit}
              options={[
                { value: "hour", label: "Por hora/fração" },
                { value: "minute", label: "Por minuto" },
              ]}
            />

            <View style={styles.rateRow}>
              <View style={styles.rateField}>
                <TicketTextField
                  label="Carro"
                  icon="car-outline"
                  prefix="R$"
                  value={carAdditionalRate}
                  onChangeText={(text) => setCarAdditionalRate(sanitizeCurrencyInput(text))}
                  placeholder="10,00"
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.rateField}>
                <TicketTextField
                  label="Moto"
                  icon="bicycle-outline"
                  prefix="R$"
                  value={motorcycleAdditionalRate}
                  onChangeText={(text) => setMotorcycleAdditionalRate(sanitizeCurrencyInput(text))}
                  placeholder="6,00"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          </TicketFormCard>

          <TicketFormCard>
            <Text style={styles.sectionLabel}>Rodapé do Comprovante</Text>
            <TicketTextField
              label="Mensagem personalizada"
              value={footerMessage}
              onChangeText={setFooterMessage}
              placeholder="Obrigado pela preferência! Volte sempre."
              multiline
              numberOfLines={3}
            />
          </TicketFormCard>

          <TicketButton label="Salvar Alterações" icon="save-outline" onPress={handleSave} loading={saving} />

          <TicketFormCard>
            <Text style={styles.sectionLabel}>Conta</Text>
            <Text style={styles.body}>{user?.email}</Text>
            <TicketButton label="Sair da conta" icon="log-out-outline" variant="secondary" onPress={handleLogout} />
          </TicketFormCard>

          <TicketFormCard>
            <Text style={styles.sectionLabel}>Suporte</Text>
            <Text style={styles.caption}>
              Precisa de ajuda? Fale com a gente pelo WhatsApp {SUPPORT_WHATSAPP_DISPLAY} ou pelo e-mail {SUPPORT_EMAIL}.
            </Text>
            <TicketButton
              label="Falar com o Suporte"
              icon="logo-whatsapp"
              variant="secondary"
              onPress={() => openSupportWhatsApp()}
            />
            <TicketButton
              label="Enviar e-mail"
              icon="mail-outline"
              variant="secondary"
              onPress={() => openSupportEmail()}
            />
          </TicketFormCard>

          <TicketFormCard>
            <Text style={styles.sectionLabel}>Legal</Text>
            <TicketButton
              label="Política de Privacidade"
              icon="document-text-outline"
              variant="secondary"
              onPress={() => router.push("/privacy-policy")}
            />
          </TicketFormCard>

          <TicketFormCard>
            <Text style={styles.caption}>Versão do app</Text>
            <Text style={styles.body}>1.0.0</Text>
          </TicketFormCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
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
    fontWeight: "800",
    color: "#F5F5F0",
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  caption: {
    fontSize: 13,
    fontWeight: "500",
    color: ticketColors.textMuted,
  },
  body: {
    fontSize: 15,
    fontWeight: "500",
    color: ticketColors.textPrimary,
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  statusTextGroup: {
    flex: 1,
    gap: 2,
  },
  rateRow: {
    flexDirection: "row",
    gap: 12,
  },
  rateField: {
    flex: 1,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.inputBackground,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: ticketColors.textMuted,
  },
  chipLabelActive: {
    color: ticketColors.accentText,
  },
});
