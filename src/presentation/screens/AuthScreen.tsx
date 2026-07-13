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
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { useGoogleSignIn } from "@/presentation/hooks/useGoogleSignIn";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { APP_NAME, CURRENCY_FORMATTER, WEB_NARROW_BREAKPOINT } from "@/shared/constants/app";
import { showAlert } from "@/shared/utils/alert";

type Mode = "login" | "register";

// Verde do selo "PAGO" do painel (RecentExitsPanel) — reaproveitado aqui só
// como valor solto porque é o único outro lugar que usa essa cor; não vale
// promovê-la para o ticketColors compartilhado por um único uso a mais.
const PAID_GREEN = "#2E8B57";

/**
 * Coleção de "tickets" decorativos que preenche o espaço vazio entre o
 * texto e o card de login/cadastro na web larga — puramente ilustrativo,
 * reforça a metáfora de comprovante de estacionamento com exemplos variados
 * (moto entrando, carro pago, moto ainda no pátio).
 */
const DECORATIVE_TICKETS: {
  spot: string;
  plate: string;
  model: string;
  vehicleIcon: keyof typeof Ionicons.glyphMap;
  statusLine: string;
  tagLabel: string;
  tagValue: string;
  tagColor: string;
  tagTextColor: string;
  rotate: string;
  offset: { top: number; left: number };
}[] = [
  {
    spot: "M-01",
    plate: "QXR4F88",
    model: "Yamaha Fazer 250",
    vehicleIcon: "bicycle-outline",
    statusLine: "Entrada às 16:30 · há 5 min",
    tagLabel: "FATURAMENTO HOJE",
    tagValue: CURRENCY_FORMATTER.format(730),
    tagColor: ticketColors.accent,
    tagTextColor: ticketColors.accentText,
    rotate: "-3deg",
    offset: { top: 0, left: 10 },
  },
  {
    spot: "B-14",
    plate: "ABC1D23",
    model: "Fiat Argo",
    vehicleIcon: "car-sport-outline",
    statusLine: "Saída às 09:54 · concluída",
    tagLabel: "TICKET",
    tagValue: "PAGO",
    tagColor: PAID_GREEN,
    tagTextColor: "#F5F5F0",
    rotate: "5deg",
    offset: { top: 190, left: 70 },
  },
  {
    spot: "C-08",
    plate: "JLK5G21",
    model: "Honda CG 160",
    vehicleIcon: "bicycle-outline",
    statusLine: "Entrada às 11:20 · há 1h12",
    tagLabel: "NO PÁTIO",
    tagValue: "1h12",
    tagColor: ticketColors.link,
    tagTextColor: "#F5F5F0",
    rotate: "-7deg",
    offset: { top: 380, left: 0 },
  },
];

const HERO_DESCRIPTION =
  "Registre entradas e saídas, gere tickets e cobranças na hora e acompanhe o faturamento do seu estacionamento em tempo real.";

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; title: string; description: string }[] = [
  { icon: "exit-outline", title: "Entradas e saídas", description: "Registre cada veículo em poucos toques." },
  { icon: "print-outline", title: "Tickets e cobranças", description: "Impressão e pagamento na saída, sem fila." },
  {
    icon: "bar-chart-outline",
    title: "Faturamento em tempo real",
    description: "Acompanhe o caixa do dia de qualquer lugar.",
  },
];

export function AuthScreen() {
  const { login, register, loginWithGoogle } = useAuth();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === "web" && width >= WEB_NARROW_BREAKPOINT;
  // Só cabe uma terceira coluna de tickets decorativos quando sobra espaço
  // de verdade entre o texto e o card de login — abaixo disso, os dois já
  // disputam a largura entre si.
  const showDecorCollage = isWideWeb && width >= 1180;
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

  const brandBlock = (
    <View style={styles.brandRow}>
      <View style={styles.logoBadge}>
        <Text style={styles.logoLetter}>P</Text>
      </View>
      <Text style={styles.wordmark}>
        <Text style={styles.wordmarkTicket}>Ticket</Text>
        <Text style={styles.wordmarkPark}>Park</Text>
      </Text>
    </View>
  );

  const footerBlock = (
    <>
      <Text style={styles.footerText}>{APP_NAME.toUpperCase()} · SUA VAGA EM SEGUNDOS</Text>
      <Pressable onPress={() => router.push("/privacy-policy")} hitSlop={8}>
        <Text style={styles.privacyLink}>Política de Privacidade</Text>
      </Pressable>
    </>
  );

  const featureListBlock = (isNarrow: boolean) => (
    <View style={isNarrow ? styles.heroFeatureList : styles.featureList}>
      {FEATURES.map((feature) => (
        <View key={feature.title} style={styles.featureRow}>
          <View style={styles.featureIconBadge}>
            <Ionicons name={feature.icon} size={18} color={ticketColors.accent} />
          </View>
          <View style={styles.featureTextGroup}>
            <Text style={styles.featureTitle}>{feature.title}</Text>
            <Text style={styles.featureDescription}>{feature.description}</Text>
          </View>
        </View>
      ))}
    </View>
  );

  const cardBlock = (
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
              <Pressable style={styles.forgotWrapper} onPress={() => router.push("/forgot-password")}>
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
  );

  if (isWideWeb) {
    return (
      <KeyboardAvoidingView style={styles.page} behavior={undefined}>
        <View style={styles.wideRow}>
          <View style={styles.leftPanel}>
            {brandBlock}

            <View style={styles.leftContent}>
              <Text style={styles.eyebrow}>PAINEL DO OPERADOR</Text>
              <Text style={styles.headline}>
                Controle o pátio inteiro em <Text style={styles.headlineAccent}>segundos.</Text>
              </Text>
              <Text style={styles.leftDescription}>{HERO_DESCRIPTION}</Text>

              {featureListBlock(false)}
            </View>

            <Text style={styles.leftFooterText}>{APP_NAME.toUpperCase()} · SUA VAGA EM SEGUNDOS</Text>
          </View>

          {showDecorCollage && (
            <View style={styles.decorCollage}>
              {DECORATIVE_TICKETS.map((ticket) => (
                <View
                  key={ticket.plate}
                  style={[
                    styles.decorativeCard,
                    { top: ticket.offset.top, left: ticket.offset.left, transform: [{ rotate: ticket.rotate }] },
                  ]}
                >
                  <View style={styles.decorativeTopRow}>
                    <Text style={styles.decorativeEyebrow}>VAGA</Text>
                    <View style={styles.decorativeSpotBadge}>
                      <Text style={styles.decorativeSpotText}>{ticket.spot}</Text>
                    </View>
                  </View>
                  <View style={styles.decorativeVehicleRow}>
                    <View style={styles.decorativeVehicleIcon}>
                      <Ionicons name={ticket.vehicleIcon} size={20} color={ticketColors.textPrimary} />
                    </View>
                    <View>
                      <Text style={styles.decorativePlate}>{ticket.plate}</Text>
                      <Text style={styles.decorativeModel}>{ticket.model}</Text>
                    </View>
                  </View>
                  <Text style={styles.decorativeEntry}>{ticket.statusLine}</Text>

                  <View style={[styles.decorativeTag, { backgroundColor: ticket.tagColor }]}>
                    <Text style={[styles.decorativeTagLabel, { color: ticket.tagTextColor }]}>{ticket.tagLabel}</Text>
                    <Text style={[styles.decorativeTagValue, { color: ticket.tagTextColor }]}>{ticket.tagValue}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <ScrollView contentContainerStyle={styles.wideRightScroll} keyboardShouldPersistTaps="handled">
            {cardBlock}
            {footerBlock}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {brandBlock}

        <View style={styles.heroContent}>
          <Text style={styles.heroEyebrow}>PAINEL DO OPERADOR</Text>
          <Text style={styles.heroHeadline}>
            Controle o pátio inteiro em <Text style={styles.headlineAccent}>segundos.</Text>
          </Text>
          <Text style={styles.heroDescription}>{HERO_DESCRIPTION}</Text>

          {featureListBlock(true)}
        </View>

        {cardBlock}
        {footerBlock}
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
  wideRow: {
    flex: 1,
    flexDirection: "row",
  },
  decorCollage: {
    width: 300,
    height: 620,
    alignSelf: "center",
  },
  leftPanel: {
    flex: 1,
    maxWidth: 640,
    paddingHorizontal: 56,
    paddingVertical: 48,
    justifyContent: "center",
    gap: 48,
  },
  leftContent: {
    gap: 16,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    color: ticketColors.link,
  },
  headline: {
    fontSize: 44,
    lineHeight: 50,
    fontWeight: "800",
    color: "#F5F5F0",
    maxWidth: 480,
  },
  headlineAccent: {
    color: ticketColors.accent,
  },
  leftDescription: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.65)",
    maxWidth: 440,
  },
  featureList: {
    gap: 18,
    marginTop: 8,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  featureIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(244, 239, 226, 0.08)",
  },
  featureTextGroup: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#F5F5F0",
  },
  featureDescription: {
    fontSize: 13,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.55)",
  },
  decorativeCard: {
    position: "absolute",
    width: 260,
    backgroundColor: ticketColors.card,
    borderRadius: 18,
    padding: 16,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  decorativeTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  decorativeEyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    color: ticketColors.textMuted,
  },
  decorativeSpotBadge: {
    backgroundColor: ticketColors.cardAlt,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  decorativeSpotText: {
    fontSize: 11,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  decorativeVehicleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  decorativeVehicleIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ticketColors.cardAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  decorativePlate: {
    fontSize: 16,
    fontWeight: "800",
    color: ticketColors.textPrimary,
    letterSpacing: 0.5,
  },
  decorativeModel: {
    fontSize: 12,
    color: ticketColors.textMuted,
  },
  decorativeEntry: {
    fontSize: 11,
    fontWeight: "600",
    color: ticketColors.textMuted,
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: ticketColors.inputBorder,
    paddingTop: 8,
  },
  decorativeTag: {
    position: "absolute",
    top: -46,
    right: -24,
    backgroundColor: ticketColors.accent,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 2,
    transform: [{ rotate: "4deg" }],
  },
  decorativeTagLabel: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
    color: ticketColors.accentText,
    opacity: 0.75,
  },
  decorativeTagValue: {
    fontSize: 16,
    fontWeight: "800",
    color: ticketColors.accentText,
  },
  leftFooterText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: ticketColors.footerText,
  },
  wideRightScroll: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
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
  heroContent: {
    alignItems: "center",
    gap: 14,
    width: "100%",
    maxWidth: 380,
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    color: ticketColors.link,
    textAlign: "center",
  },
  heroHeadline: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    color: "#F5F5F0",
    textAlign: "center",
    maxWidth: 320,
  },
  heroDescription: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: "rgba(244, 239, 226, 0.75)",
    textAlign: "center",
    maxWidth: 360,
  },
  heroFeatureList: {
    gap: 18,
    marginTop: 8,
    width: "100%",
    maxWidth: 320,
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
