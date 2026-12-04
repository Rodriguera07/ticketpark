import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { useGoogleSignIn } from "@/presentation/hooks/useGoogleSignIn";
import { useReducedMotion } from "@/presentation/hooks/useReducedMotion";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { GoogleGlyph } from "@/presentation/components/GoogleGlyph";
import { ParkingTopDownScene } from "@/presentation/components/ParkingTopDownScene";
import { showAlert } from "@/shared/utils/alert";
import { openSupportWhatsApp } from "@/shared/utils/support";
import { bodyFont, fontFamily } from "@/presentation/theme/fonts";

type Mode = "login" | "register";

// Corte único pedido pelo design ("After"): < 768 = mobile (hero no topo,
// sheet sobrepondo por baixo); >= 768 = card central com hero à esquerda e
// sheet à direita. Mantido local a esta tela — os breakpoints globais
// (TABLET_BREAKPOINT/DESKTOP_BREAKPOINT de outras telas) usam outros cortes
// pra outros layouts.
const DESKTOP_BREAKPOINT = 768;
const ULTRAWIDE_MAX_WIDTH = 1040;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Toque mínimo de 44x44 em linhas compactas (checkbox, "Esqueci a senha")
// sem precisar reservar 44px de altura visual.
const COMPACT_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

// Paleta "After" (hero oceânico + sheet branco) — local a esta tela. O resto
// do app usa o tema escuro de `ticketPalette.ts`; essa reskin não toca nele.
const AUTH_COLORS = {
  heroGradient: ["#007791", "#0B4F6C", "#0F172A"] as const,
  heroGradientLocations: [0, 0.48, 1] as const,
  surface: "#FFFFFF",
  desktopBackdrop: "#F1F5F9",
  border: "#E2E8F0",
  textPrimary: "#0F172A",
  textSecondary: "#64748B",
  textFaint: "#94A3B8",
  accentTeal: "#0B4F6C",
  accentTealHover: "#083B52",
  accentEmerald: "#10B981",
  inputBg: "#F8FAFC",
  danger: "#DC2626",
};

export function AuthScreen() {
  const { login, register, loginWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();

  const isDesktop = width >= DESKTOP_BREAKPOINT;

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | "confirm" | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [mode, fadeAnim]);

  useEffect(() => {
    if (reducedMotion) {
      pulseAnim.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, pulseAnim]);

  const handleGoogleSuccess = useCallback(
    async (googleIdToken: string) => {
      setGeneralError(null);
      setGoogleSubmitting(true);
      try {
        await loginWithGoogle(googleIdToken);
      } catch (err) {
        setGeneralError(err instanceof Error ? err.message : "Não foi possível continuar com o Google.");
      } finally {
        setGoogleSubmitting(false);
      }
    },
    [loginWithGoogle]
  );

  const handleGoogleError = useCallback((message: string) => {
    setGoogleSubmitting(false);
    setGeneralError(message);
  }, []);

  const googleSignIn = useGoogleSignIn({ onSuccess: handleGoogleSuccess, onError: handleGoogleError });

  // TODO: sem credenciais OAuth configuradas (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
  // só avisa — a integração real já existe em useGoogleSignIn/AuthContext.
  async function handleGooglePress() {
    if (!googleSignIn.configured) {
      showAlert(
        "Login com Google ainda não configurado",
        "Para habilitar, configure as credenciais OAuth do Google (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID)."
      );
      return;
    }
    setGeneralError(null);
    setGoogleSubmitting(true);
    try {
      const result = await googleSignIn.promptAsync();
      if (result.type !== "success") {
        setGoogleSubmitting(false);
      }
    } catch (error) {
      // Sem o try/catch, uma falha ao abrir a tela de login do Google (sem
      // navegador disponível, erro nativo pontual etc.) deixava o botão preso
      // desabilitado com o spinner girando até a tela ser desmontada/remontada.
      setGoogleSubmitting(false);
      setGeneralError(error instanceof Error ? error.message : "Não foi possível abrir o login do Google. Tente novamente.");
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setGeneralError(null);
    setEmailError(null);
    setPasswordError(null);
    setConfirmPassword("");
    setAcceptedPolicy(false);
  }

  const submitDisabled = !email.trim() || !password || submitting;

  async function handleSubmit() {
    setGeneralError(null);
    let hasFieldError = false;

    if (!email.trim()) {
      setEmailError("Informe seu e-mail.");
      hasFieldError = true;
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      setEmailError("Informe um e-mail válido.");
      hasFieldError = true;
    } else {
      setEmailError(null);
    }

    if (!password) {
      setPasswordError("Informe sua senha.");
      hasFieldError = true;
    } else {
      setPasswordError(null);
    }

    if (hasFieldError) return;

    if (mode === "register" && password !== confirmPassword) {
      setGeneralError("As senhas não coincidem.");
      return;
    }
    if (mode === "register" && !acceptedPolicy) {
      setGeneralError("Você precisa aceitar a Política de Privacidade para criar uma conta.");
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
      setGeneralError(err instanceof Error ? err.message : "Não foi possível continuar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  const heroTopBar = (
    <View style={[styles.heroTopBar, { paddingTop: isDesktop ? 0 : insets.top + 12 }]}>
      <View style={styles.brandRow}>
        <BrandLogo size={26} />
        <Text style={styles.brandWordmark}>Go Ticket Park</Text>
      </View>
      <Pressable
        onPress={() => openSupportWhatsApp()}
        hitSlop={COMPACT_HIT_SLOP}
        accessibilityRole="link"
        accessibilityLabel="Ajuda"
        style={styles.helpButton}
      >
        <Ionicons name="help-circle-outline" size={16} color="#FFFFFF" />
        <Text style={styles.helpLabel}>Ajuda</Text>
      </Pressable>
    </View>
  );

  const heroCopy = (
    <View style={styles.heroCopy}>
      <View style={styles.livePill}>
        <Animated.View
          style={[
            styles.pulseDot,
            {
              opacity: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
              transform: [{ scale: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.15] }) }],
            },
          ]}
        />
        <Text style={styles.livePillLabel}>142 vagas livres agora</Text>
      </View>
      <Text style={[styles.heroTitle, isDesktop && styles.heroTitleDesktop]}>Estacione sem perder tempo.</Text>
      {isDesktop && (
        <Text style={styles.heroSubtitle}>
          Registre a entrada pela placa, acompanhe o pátio em tempo real e entregue o comprovante na hora — tudo em
          um único acesso.
        </Text>
      )}
    </View>
  );

  const heroBlock = (
    <LinearGradient
      colors={AUTH_COLORS.heroGradient}
      locations={AUTH_COLORS.heroGradientLocations}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.85, y: 1 }}
      style={[styles.hero, isDesktop ? styles.heroDesktop : heroMobileStyleForMode(mode)]}
    >
      <ParkingTopDownScene style={StyleSheet.absoluteFillObject} />
      <View style={styles.heroOverlay} pointerEvents="none" />
      {heroTopBar}
      {heroCopy}
    </LinearGradient>
  );

  const formView = (
    <View style={styles.viewContainer}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continuar com o Google"
        accessibilityState={{ disabled: googleSubmitting, busy: googleSubmitting }}
        style={({ pressed }) => [styles.authBtn, styles.btnGoogle, pressed && styles.pressed]}
        onPress={handleGooglePress}
        disabled={googleSubmitting}
      >
        {googleSubmitting ? (
          <ActivityIndicator color={AUTH_COLORS.textPrimary} />
        ) : (
          <>
            <GoogleGlyph size={18} />
            <Text style={styles.btnOutlineLabel}>Continuar com Google</Text>
          </>
        )}
      </Pressable>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>ou e-mail</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.field}>
        <View
          style={[
            styles.inputWrapper,
            focusedField === "email" && styles.inputWrapperFocused,
            emailError && styles.inputWrapperError,
          ]}
        >
          <Ionicons name="mail-outline" size={18} color={AUTH_COLORS.textFaint} />
          <TextInput
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setEmailError(null);
            }}
            placeholder="seu@email.com"
            placeholderTextColor={AUTH_COLORS.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            onFocus={() => setFocusedField("email")}
            onBlur={() => setFocusedField(null)}
            style={styles.input}
            accessibilityLabel="E-mail"
          />
        </View>
        {emailError && (
          <Text style={styles.fieldError} accessibilityLiveRegion="polite">
            {emailError}
          </Text>
        )}
      </View>

      <View style={styles.field}>
        <View
          style={[
            styles.inputWrapper,
            focusedField === "password" && styles.inputWrapperFocused,
            passwordError && styles.inputWrapperError,
          ]}
        >
          <Ionicons name="lock-closed-outline" size={18} color={AUTH_COLORS.textFaint} />
          <TextInput
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setPasswordError(null);
            }}
            placeholder="Sua senha"
            placeholderTextColor={AUTH_COLORS.textFaint}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            onFocus={() => setFocusedField("password")}
            onBlur={() => setFocusedField(null)}
            style={styles.input}
            accessibilityLabel="Senha"
          />
          <Pressable
            onPress={() => setShowPassword((value) => !value)}
            hitSlop={COMPACT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? "Ocultar senha" : "Mostrar senha"}
            style={styles.togglePassBtn}
          >
            <Text style={styles.togglePassLabel}>{showPassword ? "Ocultar" : "Mostrar"}</Text>
          </Pressable>
        </View>
        {passwordError && (
          <Text style={styles.fieldError} accessibilityLiveRegion="polite">
            {passwordError}
          </Text>
        )}
      </View>

      {mode === "register" && (
        <View style={styles.field}>
          <View style={[styles.inputWrapper, focusedField === "confirm" && styles.inputWrapperFocused]}>
            <Ionicons name="lock-closed-outline" size={18} color={AUTH_COLORS.textFaint} />
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repita sua senha"
              placeholderTextColor={AUTH_COLORS.textFaint}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              onFocus={() => setFocusedField("confirm")}
              onBlur={() => setFocusedField(null)}
              style={styles.input}
              accessibilityLabel="Confirmar senha"
            />
          </View>
        </View>
      )}

      {mode === "login" ? (
        <View style={styles.rowLineEnd}>
          <Pressable onPress={() => router.push("/forgot-password")} hitSlop={COMPACT_HIT_SLOP} accessibilityRole="link">
            <Text style={styles.forgotLabel}>Esqueci a senha</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          style={styles.rememberRow}
          onPress={() => setAcceptedPolicy((value) => !value)}
          hitSlop={COMPACT_HIT_SLOP}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: acceptedPolicy }}
        >
          <View style={[styles.checkbox, acceptedPolicy && styles.checkboxChecked]}>
            {acceptedPolicy && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
          </View>
          <Text style={styles.rememberLabel}>
            Li e aceito a{" "}
            <Text style={styles.policyLink} onPress={() => router.push("/privacy-policy")}>
              Política de Privacidade
            </Text>
          </Text>
        </Pressable>
      )}

      {generalError && (
        <Text style={styles.generalError} accessibilityLiveRegion="assertive">
          {generalError}
        </Text>
      )}

      <Pressable
        style={({ pressed }) => [
          styles.authBtn,
          styles.btnPrimary,
          submitDisabled && styles.submitButtonDisabled,
          pressed && !submitDisabled && styles.pressed,
        ]}
        onPress={handleSubmit}
        disabled={submitDisabled}
        accessibilityRole="button"
        accessibilityLabel={mode === "login" ? "Entrar" : "Criar conta"}
        accessibilityState={{ disabled: submitDisabled, busy: submitting }}
      >
        {submitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.btnPrimaryLabel}>{mode === "login" ? "Entrar no Go Ticket Park" : "Criar conta"}</Text>
        )}
      </Pressable>
    </View>
  );

  const sheetHeaderDesktop = isDesktop && (
    <View style={styles.sheetHeaderDesktop}>
      <Text style={styles.sheetHeading}>{mode === "login" ? "Acesse sua conta" : "Crie sua conta"}</Text>
      <Text style={styles.sheetSubheading}>
        {mode === "login" ? "Entre com e-mail e senha ou use o Google" : "Leva menos de um minuto"}
      </Text>
    </View>
  );

  const sheetBlock = (
    <View style={[styles.sheet, isDesktop ? styles.sheetDesktop : styles.sheetMobile]}>
      {sheetHeaderDesktop}

      <Animated.View style={{ opacity: fadeAnim }}>{formView}</Animated.View>

      <View style={styles.sheetFooter}>
        {mode === "login" ? (
          <Pressable onPress={() => switchMode("register")} hitSlop={COMPACT_HIT_SLOP} accessibilityRole="link">
            <Text style={styles.memberPrompt}>
              Novo por aqui? <Text style={styles.memberPromptLink}>Criar conta</Text>
            </Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => switchMode("login")} hitSlop={COMPACT_HIT_SLOP} accessibilityRole="link">
            <Text style={styles.memberPrompt}>
              Já tem uma conta? <Text style={styles.memberPromptLink}>Entrar</Text>
            </Text>
          </Pressable>
        )}
        <Text style={styles.termsText}>
          Ao continuar, você concorda com nossa{" "}
          <Text style={styles.termsLink} onPress={() => router.push("/privacy-policy")}>
            Política de Privacidade
          </Text>
          .
        </Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.page, isDesktop && styles.pageDesktop]}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.flexFill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[styles.shell, isDesktop && styles.shellDesktop]}>
          {heroBlock}
          {sheetBlock}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// No mobile, o hero encolhe quando o formulário (login/cadastro) precisa de
// mais espaço — mantém a regra de "zero scroll" em telas baixas em vez de
// travar numa proporção fixa de 57% que sobraria pouco pro sheet no modo
// cadastro (mais campos: confirmar senha + checkbox de política).
function heroMobileStyleForMode(mode: Mode) {
  if (mode === "register") return { flexBasis: "34%" as const, flexGrow: 0, flexShrink: 0 };
  return { flexBasis: "44%" as const, flexGrow: 0, flexShrink: 0 };
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: AUTH_COLORS.surface,
  },
  pageDesktop: {
    backgroundColor: AUTH_COLORS.desktopBackdrop,
    alignItems: "center",
    justifyContent: "center",
  },
  flexFill: {
    flex: 1,
  },
  pressed: {
    opacity: 0.85,
  },
  shell: {
    flex: 1,
    width: "100%",
    backgroundColor: AUTH_COLORS.surface,
  },
  shellDesktop: {
    // Não usar o atalho `flex: 0` aqui — ele define flexBasis: 0%, que no
    // eixo principal (vertical, container pai em coluna) ganha prioridade
    // sobre `height`/`maxHeight` e colapsa o card inteiro pra 0px. `shell`
    // (base) usa `flex: 1`, que já expande pra flexBasis: 0% — precisa
    // zerar grow/shrink E voltar flexBasis pra "auto" aqui, senão o
    // flexBasis: 0% herdado de `shell` continua colapsando a altura.
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: "auto",
    flexDirection: "row",
    width: "92%",
    maxWidth: ULTRAWIDE_MAX_WIDTH,
    height: "88%",
    maxHeight: 680,
    borderRadius: 32,
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.18,
    shadowRadius: 48,
    elevation: 12,
  },
  // --- hero ---
  hero: {
    position: "relative",
    overflow: "hidden",
    paddingHorizontal: 22,
    paddingBottom: 28,
    justifyContent: "space-between",
  },
  heroDesktop: {
    width: "54%",
    height: "100%",
    paddingHorizontal: 40,
    paddingVertical: 32,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#0B172C40",
  },
  heroTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandWordmark: {
    fontSize: 15,
    fontFamily: fontFamily("bold"),
    color: "#FFFFFF",
  },
  helpButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  helpLabel: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: "#FFFFFF",
  },
  heroCopy: {
    gap: 10,
    maxWidth: 360,
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-start",
    backgroundColor: "#0F172AA6",
    borderWidth: 1,
    borderColor: "#10B98166",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: AUTH_COLORS.accentEmerald,
  },
  livePillLabel: {
    fontSize: 11.5,
    fontFamily: bodyFont("medium"),
    color: "#ECFDF5",
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 34,
    fontFamily: fontFamily("extrabold"),
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },
  heroTitleDesktop: {
    fontSize: 38,
    lineHeight: 42,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 21,
    fontFamily: bodyFont("medium"),
    color: "#E2E8F0",
    maxWidth: 340,
  },
  // --- sheet (action sheet / card) ---
  sheet: {
    backgroundColor: AUTH_COLORS.surface,
    justifyContent: "space-between",
  },
  sheetMobile: {
    flex: 1,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    marginTop: -28,
    paddingTop: 24,
    paddingHorizontal: 22,
    paddingBottom: 18,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.12,
    shadowRadius: 30,
    elevation: 10,
  },
  sheetDesktop: {
    width: "46%",
    height: "100%",
    paddingHorizontal: 44,
    paddingVertical: 36,
  },
  sheetHeaderDesktop: {
    marginBottom: 20,
  },
  sheetHeading: {
    fontSize: 24,
    fontFamily: fontFamily("bold"),
    color: AUTH_COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  sheetSubheading: {
    fontSize: 14,
    fontFamily: bodyFont("medium"),
    color: AUTH_COLORS.textSecondary,
    marginTop: 4,
  },
  viewContainer: {
    gap: 12,
  },
  // --- botões ---
  authBtn: {
    height: 50,
    minHeight: 44,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  btnGoogle: {
    backgroundColor: AUTH_COLORS.surface,
    borderWidth: 1.5,
    borderColor: AUTH_COLORS.border,
  },
  btnOutline: {
    backgroundColor: AUTH_COLORS.surface,
    borderWidth: 1.5,
    borderColor: AUTH_COLORS.border,
  },
  btnOutlineLabel: {
    fontSize: 15,
    fontFamily: bodyFont("semibold"),
    color: AUTH_COLORS.textPrimary,
  },
  btnPrimary: {
    backgroundColor: AUTH_COLORS.accentTeal,
    marginTop: 2,
  },
  btnPrimaryLabel: {
    fontSize: 15,
    fontFamily: bodyFont("bold"),
    color: "#FFFFFF",
  },
  submitButtonDisabled: {
    opacity: 0.45,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: AUTH_COLORS.border,
  },
  dividerLabel: {
    fontSize: 11,
    fontFamily: bodyFont("medium"),
    letterSpacing: 1,
    color: AUTH_COLORS.textFaint,
  },
  // --- campos ---
  field: {
    gap: 5,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: AUTH_COLORS.inputBg,
    borderWidth: 1.5,
    borderColor: AUTH_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    minHeight: 44,
  },
  inputWrapperFocused: {
    borderColor: AUTH_COLORS.accentTeal,
    backgroundColor: AUTH_COLORS.surface,
  },
  inputWrapperError: {
    borderColor: AUTH_COLORS.danger,
  },
  input: {
    flex: 1,
    // Sem isso, o input (um <input> nativo na web) se recusa a encolher
    // abaixo da própria largura de conteúdo conforme o texto cresce — ele
    // empurra por cima do irmão ao lado (botão "Mostrar/Ocultar") em vez de
    // dividir o espaço, fazendo o botão parecer "dentro" da caixa de senha.
    minWidth: 0,
    fontSize: 15,
    fontFamily: bodyFont("medium"),
    color: AUTH_COLORS.textPrimary,
    // Remove o contorno de foco padrão do navegador — o anel de
    // inputWrapperFocused já indica o campo ativo.
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null),
  },
  togglePassBtn: {
    flexShrink: 0,
  },
  togglePassLabel: {
    fontSize: 12,
    fontFamily: bodyFont("bold"),
    color: AUTH_COLORS.textSecondary,
  },
  fieldError: {
    fontSize: 12,
    fontFamily: bodyFont("semibold"),
    color: AUTH_COLORS.danger,
  },
  rowLineEnd: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  forgotLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: AUTH_COLORS.accentTeal,
  },
  rememberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: AUTH_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: AUTH_COLORS.accentTeal,
    borderColor: AUTH_COLORS.accentTeal,
  },
  rememberLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: AUTH_COLORS.textSecondary,
  },
  policyLink: {
    color: AUTH_COLORS.accentTeal,
    textDecorationLine: "underline",
  },
  generalError: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: AUTH_COLORS.danger,
    textAlign: "center",
  },
  // --- rodapé ---
  sheetFooter: {
    alignItems: "center",
    gap: 6,
    marginTop: 14,
  },
  memberPrompt: {
    fontSize: 13.5,
    fontFamily: bodyFont("medium"),
    color: AUTH_COLORS.textPrimary,
  },
  memberPromptLink: {
    fontFamily: bodyFont("bold"),
    color: AUTH_COLORS.accentTeal,
    textDecorationLine: "underline",
  },
  termsText: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: bodyFont("medium"),
    color: AUTH_COLORS.textFaint,
    textAlign: "center",
  },
  termsLink: {
    textDecorationLine: "underline",
    color: AUTH_COLORS.textFaint,
  },
});
