import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MONTHLY_PLAN_PRICE } from "@/domain/entities/Subscription";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { ChargePanel } from "@/presentation/components/ChargePanel";
import { useTrial } from "@/presentation/contexts/TrialContext";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { APP_NAME, CURRENCY_FORMATTER } from "@/shared/constants/app";
import { CheckoutMethod } from "@/shared/constants/payments";
import { isValidCpfCnpj, maskCpfCnpj } from "@/shared/utils/formatters";
import { showAlert } from "@/shared/utils/alert";

const BENEFITS = [
  "Check-in e check-out ilimitados",
  "Relatórios de faturamento por período",
  "Comprovantes impressos automaticamente",
];

export function CheckoutScreen() {
  const { user } = useAuth();
  const { activateSubscription } = useTrial();
  const [payerName, setPayerName] = useState("");
  const [payerCpfCnpj, setPayerCpfCnpj] = useState("");
  const [method, setMethod] = useState<CheckoutMethod | null>(null);

  const payerDataValid = payerName.trim().length >= 3 && isValidCpfCnpj(payerCpfCnpj);

  const handleApproved = useCallback(
    async (chargeId: string) => {
      await activateSubscription(chargeId);
      showAlert("Pagamento aprovado", `Sua assinatura do ${APP_NAME} está ativa. Bem-vindo!`, [
        { text: "Continuar", onPress: () => router.replace("/(tabs)") },
      ]);
    },
    [activateSubscription]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={12}>
          <Ionicons name="chevron-back" size={20} color={ticketColors.link} />
          <Text style={styles.backLabel}>Voltar</Text>
        </Pressable>

        <Text style={styles.title}>Ativar Plano</Text>
        <Text style={styles.subtitle}>Continue usando o {APP_NAME} sem interrupções</Text>

        <TicketFormCard style={styles.planCard}>
          <View style={styles.planHeader}>
            <Text style={styles.sectionLabel}>Plano Mensal</Text>
            <Text style={styles.planPrice}>
              {CURRENCY_FORMATTER.format(MONTHLY_PLAN_PRICE)}
              <Text style={styles.planPriceSuffix}>/mês</Text>
            </Text>
          </View>

          {BENEFITS.map((benefit) => (
            <View key={benefit} style={styles.benefitRow}>
              <Ionicons name="checkmark-circle" size={18} color={ticketColors.accent} />
              <Text style={styles.benefitText}>{benefit}</Text>
            </View>
          ))}
        </TicketFormCard>

        <Text style={styles.sectionLabelOnDark}>Dados do Pagador</Text>
        <TicketFormCard style={styles.planCard}>
          <TicketTextField
            label="Nome completo"
            placeholder="Como está no documento"
            value={payerName}
            onChangeText={setPayerName}
            autoCapitalize="words"
          />
          <TicketTextField
            label="CPF ou CNPJ"
            placeholder="000.000.000-00"
            value={payerCpfCnpj}
            onChangeText={(text) => setPayerCpfCnpj(maskCpfCnpj(text))}
            keyboardType="number-pad"
          />
        </TicketFormCard>

        <Text style={styles.sectionLabelOnDark}>Forma de Pagamento</Text>
        <View style={styles.methodRow}>
          <Pressable
            style={[styles.methodOption, method === "pix" && styles.methodOptionActive]}
            onPress={() => setMethod("pix")}
            disabled={!payerDataValid}
          >
            <Ionicons
              name="qr-code-outline"
              size={26}
              color={method === "pix" ? ticketColors.accentText : ticketColors.textMuted}
            />
            <Text style={[styles.methodLabel, method === "pix" && styles.methodLabelActive]}>PIX</Text>
          </Pressable>

          <Pressable
            style={[styles.methodOption, method === "card" && styles.methodOptionActive]}
            onPress={() => setMethod("card")}
            disabled={!payerDataValid}
          >
            <Ionicons
              name="card-outline"
              size={26}
              color={method === "card" ? ticketColors.accentText : ticketColors.textMuted}
            />
            <Text style={[styles.methodLabel, method === "card" && styles.methodLabelActive]}>Cartão</Text>
          </Pressable>
        </View>

        {!payerDataValid && (
          <Text style={styles.hintText}>Preencha nome completo e CPF/CNPJ válidos para escolher a forma de pagamento.</Text>
        )}

        {method && payerDataValid && user && (
          <TicketFormCard>
            <ChargePanel
              key={method}
              accountId={user.id}
              method={method}
              methodLabel={method === "pix" ? "PIX" : "Cartão"}
              payerName={payerName}
              payerCpfCnpj={payerCpfCnpj}
              payerEmail={user.email}
              onApproved={handleApproved}
            />
          </TicketFormCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  backLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: ticketColors.link,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "500",
    color: ticketColors.pageTitleMuted,
    marginTop: -8,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  sectionLabelOnDark: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.pageTitle,
  },
  planCard: {
    gap: 10,
  },
  planHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  planPrice: {
    fontSize: 22,
    fontWeight: "800",
    color: ticketColors.textPrimary,
  },
  planPriceSuffix: {
    fontSize: 14,
    fontWeight: "600",
    color: ticketColors.textMuted,
  },
  benefitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  benefitText: {
    fontSize: 14,
    fontWeight: "500",
    color: ticketColors.textPrimary,
    flexShrink: 1,
  },
  methodRow: {
    flexDirection: "row",
    gap: 12,
  },
  methodOption: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 18,
    borderRadius: 16,
    backgroundColor: ticketColors.card,
  },
  methodOptionActive: {
    backgroundColor: ticketColors.accent,
  },
  methodLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.textMuted,
  },
  methodLabelActive: {
    color: ticketColors.accentText,
  },
  hintText: {
    fontSize: 12,
    fontWeight: "500",
    color: ticketColors.pageTitleMuted,
    marginTop: -8,
  },
});
