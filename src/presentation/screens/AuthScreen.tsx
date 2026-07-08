import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { useGoogleSignIn } from "@/presentation/hooks/useGoogleSignIn";
import { AnimatedBackground } from "@/presentation/components/AnimatedBackground";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { APP_NAME } from "@/shared/constants/app";
import { showAlert } from "@/shared/utils/alert";

type Mode = "login" | "register";

export function AuthScreen() {
  const { login, register, loginWithGoogle } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSuccess = useCallback(
    async (googleEmail: string) => {
      setError(null);
      setGoogleSubmitting(true);
      try {
        await loginWithGoogle(googleEmail);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível continuar com o Google.");
      } finally {
        setGoogleSubmitting(false);
      }
    },
    [loginWithGoogle]
  );

  const handleGoogleError = useCallback((message: string) => {
    setGoogleSubmitting(false);
    setError(message);
  }, []);

  const googleSignIn = useGoogleSignIn({ onSuccess: handleGoogleSuccess, onError: handleGoogleError });

  async function handleGooglePress() {
    if (!googleSignIn.configured) {
      showAlert(
        "Login com Google ainda não configurado",
        "Para habilitar, configure as credenciais OAuth do Google (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID)."
      );
      return;
    }
    setError(null);
    setGoogleSubmitting(true);
    const result = await googleSignIn.promptAsync();
    if (result.type !== "success") {
      setGoogleSubmitting(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setConfirmPassword("");
  }

  async function handleSubmit() {
    setError(null);

    if (!email.trim() || !password) {
      setError("Preencha e-mail e senha para continuar.");
      return;
    }
    if (mode === "register" && password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível continuar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <AnimatedBackground />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoLetter}>P</Text>
          </View>
          <Text style={styles.wordmark}>
            <Text style={styles.wordmarkTicket}>Ticket</Text>
            <Text style={styles.wordmarkPark}>Park</Text>
          </Text>
        </View>

        <Text style={styles.heroDescription}>
          O jeito rápido de controlar o pátio: registre entradas e saídas, gere tickets e cobranças em segundos e
          acompanhe o faturamento do seu estacionamento em tempo real.
        </Text>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.metaRow}>
              <Text style={styles.metaText}>VAGA · A-27</Text>
              <Text style={styles.metaText}>N° 0042·8817</Text>
            </View>
            <Text style={styles.title}>{mode === "login" ? "Bem-vindo de volta" : "Crie sua conta"}</Text>
            <Text style={styles.subtitle}>
              {mode === "login" ? "Entre para encontrar e pagar sua vaga." : "Cadastre-se para encontrar e pagar sua vaga."}
            </Text>
          </View>

          <View style={styles.perforationRow}>
            <View style={styles.notchLeft} />
            <View style={styles.dashedLine} />
            <View style={styles.notchRight} />
          </View>

          <View style={styles.cardBottom}>
            <View style={styles.tabsTrack}>
              <Pressable
                style={[styles.tab, mode === "login" && styles.tabActive]}
                onPress={() => switchMode("login")}
              >
                <Text style={[styles.tabLabel, mode === "login" && styles.tabLabelActive]}>Entrar</Text>
              </Pressable>
              <Pressable
                style={[styles.tab, mode === "register" && styles.tabActive]}
                onPress={() => switchMode("register")}
              >
                <Text style={[styles.tabLabel, mode === "register" && styles.tabLabelActive]}>Cadastrar</Text>
              </Pressable>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>E-mail</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="mail-outline" size={18} color={ticketColors.textMuted} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="voce@email.com"
                  placeholderTextColor={ticketColors.textFaint}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Senha</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={18} color={ticketColors.textMuted} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={ticketColors.textFaint}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  style={styles.input}
                />
                <Pressable onPress={() => setShowPassword((value) => !value)} hitSlop={8}>
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={18}
                    color={ticketColors.textMuted}
                  />
                </Pressable>
              </View>
            </View>

            {mode === "register" && (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Confirmar senha</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="lock-closed-outline" size={18} color={ticketColors.textMuted} />
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="••••••••"
                    placeholderTextColor={ticketColors.textFaint}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    style={styles.input}
                  />
                </View>
              </View>
            )}

            {mode === "login" && (
              <Pressable
                style={styles.forgotWrapper}
                onPress={() => showAlert("Esqueceu a senha?", "Funcionalidade em breve.")}
              >
                <Text style={styles.forgotText}>Esqueceu a senha?</Text>
              </Pressable>
            )}

            {error && <Text style={styles.errorText}>{error}</Text>}

            <Pressable
              style={({ pressed }) => [styles.submitButton, pressed && styles.submitButtonPressed]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={ticketColors.accentText} />
              ) : (
                <Text style={styles.submitLabel}>{mode === "login" ? "Entrar" : "Criar conta"}</Text>
              )}
            </Pressable>

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>ou</Text>
              <View style={styles.orLine} />
            </View>

            <Pressable
              style={[styles.googleButton, googleSubmitting && styles.googleButtonDisabled]}
              onPress={handleGooglePress}
              disabled={googleSubmitting}
            >
              {googleSubmitting ? (
                <ActivityIndicator color={ticketColors.textPrimary} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={18} color="#4285F4" />
                  <Text style={styles.googleLabel}>Continuar com o Google</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        <Text style={styles.footerText}>{APP_NAME.toUpperCase()} · SUA VAGA EM SEGUNDOS</Text>
        <Pressable onPress={() => router.push("/privacy-policy")} hitSlop={8}>
          <Text style={styles.privacyLink}>Política de Privacidade</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const NOTCH_SIZE = 28;

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
    gap: 20,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: ticketColors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  logoLetter: {
    fontSize: 18,
    fontWeight: "800",
    color: ticketColors.accentText,
  },
  wordmark: {
    fontSize: 20,
    fontWeight: "700",
  },
  wordmarkTicket: {
    color: "#F5F5F0",
  },
  wordmarkPark: {
    color: ticketColors.accent,
  },
  heroDescription: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.75)",
    textAlign: "center",
    maxWidth: 360,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: ticketColors.card,
    borderRadius: 28,
    overflow: "hidden",
  },
  cardTop: {
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 18,
    gap: 8,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metaText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: ticketColors.textMuted,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: ticketColors.textPrimary,
    marginTop: 6,
  },
  subtitle: {
    fontSize: 14,
    color: ticketColors.textMuted,
  },
  perforationRow: {
    height: NOTCH_SIZE,
    justifyContent: "center",
  },
  dashedLine: {
    borderBottomWidth: 1.5,
    borderStyle: "dashed",
    borderColor: ticketColors.inputBorder,
    marginHorizontal: NOTCH_SIZE / 2 + 6,
  },
  notchLeft: {
    position: "absolute",
    left: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: ticketColors.notch,
  },
  notchRight: {
    position: "absolute",
    right: -NOTCH_SIZE / 2,
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: ticketColors.notch,
  },
  cardBottom: {
    paddingHorizontal: 24,
    paddingTop: 4,
    paddingBottom: 26,
    gap: 16,
  },
  tabsTrack: {
    flexDirection: "row",
    backgroundColor: ticketColors.tabTrack,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  tabActive: {
    backgroundColor: ticketColors.inputBackground,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.textMuted,
  },
  tabLabelActive: {
    color: ticketColors.textPrimary,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: ticketColors.textPrimary,
  },
  forgotWrapper: {
    alignSelf: "flex-end",
  },
  forgotText: {
    fontSize: 13,
    fontWeight: "600",
    color: ticketColors.link,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    color: ticketColors.danger,
  },
  submitButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: ticketColors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitButtonPressed: {
    opacity: 0.85,
  },
  submitLabel: {
    fontSize: 16,
    fontWeight: "800",
    color: ticketColors.accentText,
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: ticketColors.inputBorder,
  },
  orText: {
    fontSize: 12,
    fontWeight: "600",
    color: ticketColors.textMuted,
  },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 50,
    borderRadius: 14,
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  googleButtonDisabled: {
    opacity: 0.7,
  },
  googleLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  footerText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: ticketColors.footerText,
  },
  privacyLink: {
    fontSize: 12,
    fontWeight: "600",
    color: ticketColors.link,
    textDecorationLine: "underline",
    marginTop: -8,
  },
});
