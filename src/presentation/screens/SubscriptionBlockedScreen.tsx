import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MONTHLY_PLAN_PRICE } from "@/domain/entities/Subscription";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { APP_NAME, CURRENCY_FORMATTER } from "@/shared/constants/app";

export function SubscriptionBlockedScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <View style={styles.iconWrapper}>
          <Ionicons name="lock-closed" size={36} color={ticketColors.accentText} />
        </View>

        <Text style={styles.title}>Assinatura Pendente</Text>

        <Text style={styles.description}>
          Seu período gratuito de 7 dias do {APP_NAME} terminou. Assine o plano mensal para continuar
          gerenciando o estacionamento sem interrupções.
        </Text>

        <TicketButton
          label={`Assinar por ${CURRENCY_FORMATTER.format(MONTHLY_PLAN_PRICE)}/mês`}
          onPress={() => router.push("/checkout")}
          style={styles.button}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 16,
  },
  iconWrapper: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: ticketColors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#F5F5F0",
  },
  description: {
    fontSize: 15,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.7)",
    textAlign: "center",
    marginBottom: 8,
  },
  button: {
    alignSelf: "stretch",
  },
});
