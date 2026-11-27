import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ticketColors, FORM_MAX_WIDTH } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { PasswordResetNotConfiguredError } from "@/data/services/PasswordResetApiClient";
import { PASSWORD_MIN_LENGTH } from "@/shared/constants/auth";
import { APP_NAME } from "@/shared/constants/app";
import { showAlert } from "@/shared/utils/alert";
import { openSupportWhatsApp } from "@/shared/utils/support";
import { fontFamily } from "@/presentation/theme/fonts";

type Step = "email" | "reset";

export function ForgotPasswordScreen() {
  const { requestPasswordResetCode, confirmPasswordReset } = useAuth();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleRequestCode = async () => {
    setError(null);
    setNotConfigured(false);

    if (!email.trim() || !email.includes("@")) {
      setError("Informe um e-mail válido.");
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordResetCode(email);
      setStep("reset");
      showAlert("Código enviado", `Enviamos um código de 6 dígitos para ${email.trim()}.`);
    } catch (err) {
      if (err instanceof PasswordResetNotConfiguredError) {
        setNotConfigured(true);
      } else {
        setError(err instanceof Error ? err.message : "Não foi possível enviar o código. Tente novamente.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async () => {
    setError(null);

    if (!code.trim()) {
      setError("Informe o código recebido por e-mail.");
      return;
    }
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      setError(`A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset(email, code.trim(), newPassword);
      showAlert("Senha redefinida", "Sua senha foi atualizada. Entre com a nova senha.", [
        { text: "Ir para o login", onPress: () => router.replace("/auth") },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível redefinir a senha. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={12}>
            <Ionicons name="chevron-back" size={20} color={ticketColors.link} />
            <Text style={styles.backLabel}>Voltar</Text>
          </Pressable>

          <Text style={styles.title}>Esqueceu a senha?</Text>
          <Text style={styles.subtitle}>
            {step === "email"
              ? "Informe o e-mail da sua conta para receber um código de verificação."
              : `Digite o código enviado para ${email.trim()} e escolha uma nova senha.`}
          </Text>

          {notConfigured ? (
            <TicketFormCard>
              <Text style={styles.sectionLabel}>Recuperação por e-mail indisponível no momento</Text>
              <Text style={styles.body}>
                Ainda não temos o envio automático de e-mail configurado. Fale com o nosso suporte pelo WhatsApp que
                ajudamos você a recuperar o acesso.
              </Text>
              <TicketButton
                label="Falar com o Suporte"
                icon="logo-whatsapp"
                onPress={() => openSupportWhatsApp(`Olá! Esqueci a senha da minha conta (${email.trim()}) no ${APP_NAME}.`)}
              />
            </TicketFormCard>
          ) : step === "email" ? (
            <TicketFormCard>
              <TicketTextField
                label="E-mail"
                icon="mail-outline"
                value={email}
                onChangeText={setEmail}
                placeholder="voce@email.com"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
              />
              {error && <Text style={styles.errorText}>{error}</Text>}
              <TicketButton label="Enviar código" onPress={handleRequestCode} loading={submitting} />
            </TicketFormCard>
          ) : (
            <TicketFormCard>
              <TicketTextField
                label="Código de 6 dígitos"
                icon="key-outline"
                value={code}
                onChangeText={setCode}
                placeholder="000000"
                keyboardType="number-pad"
              />
              <TicketTextField
                label="Nova senha"
                icon="lock-closed-outline"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="••••••••"
                secureTextEntry
                autoCapitalize="none"
              />
              <TicketTextField
                label="Confirmar nova senha"
                icon="lock-closed-outline"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="••••••••"
                secureTextEntry
                autoCapitalize="none"
              />
              {error && <Text style={styles.errorText}>{error}</Text>}
              <TicketButton label="Redefinir senha" onPress={handleConfirmReset} loading={submitting} />
              <Pressable onPress={handleRequestCode} disabled={submitting} hitSlop={8}>
                <Text style={styles.resendText}>Não recebeu? Reenviar código</Text>
              </Pressable>
            </TicketFormCard>
          )}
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
    padding: 20,
    gap: 14,
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  backLabel: {
    fontSize: 15,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.link,
  },
  title: {
    fontSize: 26,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: fontFamily("medium"),
    color: ticketColors.pageTitleMuted,
    marginTop: -6,
    marginBottom: 4,
  },
  sectionLabel: {
    fontSize: 15,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
  },
  errorText: {
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.danger,
  },
  resendText: {
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.link,
    textAlign: "center",
  },
});
