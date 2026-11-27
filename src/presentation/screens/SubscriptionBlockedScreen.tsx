import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MONTHLY_PLAN_PRICE } from "@/domain/entities/Subscription";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { ConfirmDialog } from "@/presentation/components/ConfirmDialog";
import { APP_NAME, CURRENCY_FORMATTER } from "@/shared/constants/app";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { fontFamily } from "@/presentation/theme/fonts";

export function SubscriptionBlockedScreen() {
  const { logout } = useAuth();
  const [logoutConfirmVisible, setLogoutConfirmVisible] = useState(false);

  return (
    <PageBackground>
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

        <Pressable onPress={() => setLogoutConfirmVisible(true)} hitSlop={8} style={styles.logoutButton}>
          <Text style={styles.logoutLabel}>Sair da conta</Text>
        </Pressable>
      </View>

      <ConfirmDialog
        visible={logoutConfirmVisible}
        title="Sair da conta"
        message="Deseja realmente sair?"
        confirmLabel="Sair"
        onConfirm={() => {
          setLogoutConfirmVisible(false);
          logout();
        }}
        onCancel={() => setLogoutConfirmVisible(false)}
      />
    </SafeAreaView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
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
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.pageTitle,
  },
  description: {
    fontSize: 15,
    fontFamily: fontFamily("medium"),
    color: ticketColors.pageTitleMuted,
    textAlign: "center",
    marginBottom: 8,
  },
  button: {
    alignSelf: "stretch",
  },
  logoutButton: {
    marginTop: 4,
    padding: 8,
  },
  logoutLabel: {
    fontSize: 14,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.pageTitleMuted,
  },
});
