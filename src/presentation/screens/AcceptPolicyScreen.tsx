import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ticketColors, FORM_MAX_WIDTH } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { APP_NAME } from "@/shared/constants/app";
import { fontFamily } from "@/presentation/theme/fonts";

/**
 * Gate bloqueante de consentimento — cai aqui toda conta autenticada sem
 * registro de aceite da versão atual da política (contas de senha
 * cadastradas antes deste recurso existir, e toda conta Google, já que o
 * checkbox de cadastro só existe no fluxo de senha). Sem botão de voltar de
 * propósito: _layout.tsx redireciona pra cá até o aceite ser registrado.
 */
export function AcceptPolicyScreen() {
  const { acceptPrivacyPolicy, logout } = useAuth();
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept() {
    if (!checked) {
      setError("Marque a caixa para continuar.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await acceptPrivacyPolicy();
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível registrar o aceite agora.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Atualizamos nossa Política de Privacidade</Text>
        <Text style={styles.subtitle}>
          Antes de continuar usando o {APP_NAME}, precisamos que você confirme que leu e concorda com como tratamos seus
          dados.
        </Text>

        <TicketFormCard>
          <Text style={styles.paragraph}>
            Coletamos dados de cadastro, do seu estacionamento e das operações registradas no app para viabilizar o
            funcionamento do {APP_NAME}, processar sua assinatura e cumprir obrigações legais. Você pode excluir sua
            conta e todos os seus dados a qualquer momento em Ajustes {"→"} Conta.
          </Text>
          <Pressable onPress={() => router.push("/privacy-policy")} hitSlop={8} style={styles.linkRow}>
            <Ionicons name="document-text-outline" size={16} color={ticketColors.link} />
            <Text style={styles.linkText}>Ler a política de privacidade completa</Text>
          </Pressable>
        </TicketFormCard>

        <Pressable style={styles.checkboxRow} onPress={() => setChecked((value) => !value)} hitSlop={6}>
          <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
            {checked && <Ionicons name="checkmark" size={13} color={ticketColors.accentText} />}
          </View>
          <Text style={styles.checkboxLabel}>Li e aceito a Política de Privacidade e o tratamento dos meus dados.</Text>
        </Pressable>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TicketButton label="Aceitar e continuar" onPress={handleAccept} loading={submitting} disabled={!checked} />
        <Pressable onPress={() => logout()} hitSlop={8} style={styles.logoutRow}>
          <Text style={styles.logoutText}>Não concordo, sair da conta</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 16,
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  title: {
    fontSize: 24,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: fontFamily("medium"),
    color: ticketColors.pageTitleMuted,
    lineHeight: 20,
  },
  paragraph: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  linkText: {
    fontSize: 13.5,
    fontFamily: fontFamily("bold"),
    color: ticketColors.link,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.pageTitle,
  },
  errorText: {
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.danger,
  },
  logoutRow: {
    alignItems: "center",
    paddingVertical: 8,
  },
  logoutText: {
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.pageTitleMuted,
    textDecorationLine: "underline",
  },
});
