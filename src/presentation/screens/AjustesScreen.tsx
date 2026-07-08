import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MONTHLY_PLAN_PRICE } from "@/domain/entities/Subscription";
import { FORM_MAX_WIDTH, ticketColors } from "@/presentation/theme/ticketPalette";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { useTrial } from "@/presentation/contexts/TrialContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { APP_NAME, CURRENCY_FORMATTER, SUPPORT_WHATSAPP_DISPLAY } from "@/shared/constants/app";
import { formatCurrencyInput, maskCnpj, parseCurrencyInput, sanitizeCurrencyInput } from "@/shared/utils/formatters";
import { showAlert } from "@/shared/utils/alert";
import { openSupportWhatsApp } from "@/shared/utils/support";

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
  const [carRate, setCarRate] = useState(formatCurrencyInput(config.carRate));
  const [motorcycleRate, setMotorcycleRate] = useState(formatCurrencyInput(config.motorcycleRate));
  const [footerMessage, setFooterMessage] = useState(config.footerMessage);

  useEffect(() => {
    setName(config.name);
    setCnpj(config.cnpj);
    setCarRate(formatCurrencyInput(config.carRate));
    setMotorcycleRate(formatCurrencyInput(config.motorcycleRate));
    setFooterMessage(config.footerMessage);
  }, [config]);

  const handleSave = async () => {
    await updateConfig({
      name: name.trim() || config.name,
      cnpj,
      carRate: parseCurrencyInput(carRate),
      motorcycleRate: parseCurrencyInput(motorcycleRate),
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
              placeholder="TicketPark Estacionamento"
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
            <Text style={styles.sectionLabel}>Tarifas por Período (Preço Fixo)</Text>
            <Text style={styles.caption}>Valor único cobrado por veículo durante toda a permanência.</Text>

            <View style={styles.rateRow}>
              <View style={styles.rateField}>
                <TicketTextField
                  label="Carro"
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
                  label="Moto"
                  icon="bicycle-outline"
                  prefix="R$"
                  value={motorcycleRate}
                  onChangeText={(text) => setMotorcycleRate(sanitizeCurrencyInput(text))}
                  placeholder="40,00"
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
            <Text style={styles.caption}>Precisa de ajuda? Fale com a gente pelo WhatsApp {SUPPORT_WHATSAPP_DISPLAY}.</Text>
            <TicketButton
              label="Falar com o Suporte"
              icon="logo-whatsapp"
              variant="secondary"
              onPress={() => openSupportWhatsApp()}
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
});
