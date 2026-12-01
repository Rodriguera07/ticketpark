import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { useGoogleSignIn } from "@/presentation/hooks/useGoogleSignIn";
import { useReducedMotion } from "@/presentation/hooks/useReducedMotion";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { GoogleGlyph } from "@/presentation/components/GoogleGlyph";
import { PageBackground } from "@/presentation/components/PageBackground";
import { ticketColors, cardShadow } from "@/presentation/theme/ticketPalette";
import { showAlert } from "@/shared/utils/alert";
import { openSupportWhatsApp } from "@/shared/utils/support";
import { fontFamily } from "@/presentation/theme/fonts";

type Mode = "login" | "register";
type HeroVariant = "mobile" | "tablet" | "desktop";

// Breakpoints desta tela (independentes de plataforma — se um tablet Android
// nativo abrir com 1024px de largura, ganha o mesmo layout de 2 colunas que
// a web larga).
const TABLET_BREAKPOINT = 640;
const DESKTOP_BREAKPOINT = 1024;
const ULTRAWIDE_MAX_WIDTH = 1200;

const HERO_TITLE_SIZE: Record<HeroVariant, number> = { mobile: 28, tablet: 40, desktop: 48 };
const HERO_TITLE_LINE_HEIGHT: Record<HeroVariant, number> = { mobile: 32, tablet: 44, desktop: 52 };
const HERO_TICKET_SIZE: Record<HeroVariant, number> = { mobile: 108, tablet: 200, desktop: 240 };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Toque mínimo de 44x44 em linhas compactas (checkbox, "Esqueci a senha")
// sem precisar reservar 44px de altura visual — a área de toque cresce via
// hitSlop, a altura do layout fica no tamanho real do conteúdo.
const COMPACT_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

interface TicketIllustrationProps {
  size: number;
  floatAnim: Animated.Value;
}

/** Ticket de estacionamento ilustrado em SVG — decorativo, sem foto real. */
function TicketIllustration({ size, floatAnim }: TicketIllustrationProps) {
  const height = size * 0.62;
  return (
    <Animated.View
      style={{
        transform: [{ translateY: floatAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }],
      }}
    >
      <Svg width={size} height={height} viewBox="0 0 200 124">
        <Rect
          x="2"
          y="2"
          width="196"
          height="120"
          rx="16"
          fill={ticketColors.card}
          stroke="rgba(0,0,0,0.08)"
          strokeWidth={1.5}
        />
        <Circle cx="132" cy="2" r="8" fill={ticketColors.pageBackground} />
        <Circle cx="132" cy="122" r="8" fill={ticketColors.pageBackground} />
        <Line x1="132" y1="16" x2="132" y2="108" stroke="rgba(0,0,0,0.14)" strokeDasharray="4,5" strokeWidth={1.5} />
        <Rect x="18" y="26" width="72" height="9" rx="4.5" fill={ticketColors.accentAlt} />
        <Rect x="18" y="46" width="92" height="6" rx="3" fill="rgba(0,0,0,0.3)" />
        <Rect x="18" y="60" width="64" height="6" rx="3" fill="rgba(0,0,0,0.16)" />
        <Circle cx="32" cy="92" r="11" fill="none" stroke={ticketColors.textPrimary} strokeWidth={2} />
        <Path d="M27 92l3.5 3.5 8-8" stroke={ticketColors.textPrimary} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Rect x="148" y="20" width="3" height="84" fill="rgba(0,0,0,0.14)" />
        <Rect x="157" y="20" width="2" height="84" fill="rgba(0,0,0,0.1)" />
        <Rect x="164" y="20" width="4" height="84" fill="rgba(0,0,0,0.14)" />
        <Rect x="173" y="20" width="2" height="84" fill="rgba(0,0,0,0.1)" />
      </Svg>
    </Animated.View>
  );
}

export function AuthScreen() {
  const { login, register, loginWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();

  const isTablet = width >= TABLET_BREAKPOINT && width < DESKTOP_BREAKPOINT;
  const isDesktop = width >= DESKTOP_BREAKPOINT;

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | "confirm" | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      floatAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, floatAnim]);

  useEffect(() => {
    if (reducedMotion) {
      pulseAnim.setValue(0);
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
    const result = await googleSignIn.promptAsync();
    if (result.type !== "success") {
      setGoogleSubmitting(false);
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

  const topBar = (
    <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
      <View style={styles.brandRow}>
        <BrandLogo size={28} />
        <Text style={styles.brandName}>Go Ticket Park</Text>
      </View>
      <Pressable
        onPress={() => openSupportWhatsApp()}
        hitSlop={COMPACT_HIT_SLOP}
        accessibilityRole="link"
        accessibilityLabel="Ajuda"
        style={styles.helpButton}
      >
        <Ionicons name="help-circle-outline" size={18} color={ticketColors.textMuted} />
        <Text style={styles.helpLabel}>Ajuda</Text>
      </Pressable>
    </View>
  );

  function heroBlock(variant: HeroVariant) {
    const textGroup = (
      <View style={styles.heroTextGroup}>
        <Text style={styles.eyebrow}>ACESSO AO PÁTIO</Text>
        <Text style={[styles.heroTitle, { fontSize: HERO_TITLE_SIZE[variant], lineHeight: HERO_TITLE_LINE_HEIGHT[variant] }]}>
          Bem-vindo de volta
        </Text>
        <Text style={styles.heroSubtitle}>Entre para acompanhar entradas, pagamentos e faturamento em tempo real.</Text>
        <View style={styles.statusBadge}>
          <Animated.View
            style={[
              styles.statusDot,
              {
                opacity: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
                transform: [{ scale: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.15] }) }],
              },
            ]}
          />
          <Text style={styles.statusLabel}>PÁTIO OPERANDO</Text>
        </View>
      </View>
    );
    const ticket = <TicketIllustration size={HERO_TICKET_SIZE[variant]} floatAnim={floatAnim} />;

    if (variant === "desktop") {
      return (
        <View style={styles.heroBlockDesktop}>
          {textGroup}
          <View style={styles.heroTicketDesktopWrap}>{ticket}</View>
        </View>
      );
    }

    return (
      <View style={variant === "tablet" ? styles.heroRowTablet : styles.heroRowMobile}>
        {textGroup}
        {ticket}
      </View>
    );
  }

  const formContent = (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continuar com o Google"
        accessibilityState={{ disabled: googleSubmitting, busy: googleSubmitting }}
        style={({ pressed }) => [styles.googleButton, pressed && styles.pressed]}
        onPress={handleGooglePress}
        disabled={googleSubmitting}
      >
        {googleSubmitting ? (
          <ActivityIndicator color={ticketColors.textPrimary} />
        ) : (
          <>
            <GoogleGlyph size={18} />
            <Text style={styles.googleLabel}>Continuar com o Google</Text>
          </>
        )}
      </Pressable>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>ou e-mail</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>E-mail</Text>
        <View
          style={[
            styles.inputWrapper,
            focusedField === "email" && styles.inputWrapperFocused,
            emailError && styles.inputWrapperError,
          ]}
        >
          <Ionicons name="mail-outline" size={18} color={ticketColors.textMuted} />
          <TextInput
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setEmailError(null);
            }}
            placeholder="voce@seunegocio.com.br"
            placeholderTextColor={ticketColors.textFaint}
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
        <Text style={styles.fieldLabel}>Senha</Text>
        <View
          style={[
            styles.inputWrapper,
            focusedField === "password" && styles.inputWrapperFocused,
            passwordError && styles.inputWrapperError,
          ]}
        >
          <Ionicons name="lock-closed-outline" size={18} color={ticketColors.textMuted} />
          <TextInput
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setPasswordError(null);
            }}
            placeholder="Digite sua senha"
            placeholderTextColor={ticketColors.textFaint}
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
          >
            <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={18} color={ticketColors.textMuted} />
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
          <Text style={styles.fieldLabel}>Confirmar senha</Text>
          <View style={[styles.inputWrapper, focusedField === "confirm" && styles.inputWrapperFocused]}>
            <Ionicons name="lock-closed-outline" size={18} color={ticketColors.textMuted} />
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repita sua senha"
              placeholderTextColor={ticketColors.textFaint}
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
        <View style={styles.rowLine}>
          <Pressable
            style={styles.rememberRow}
            onPress={() => setRememberMe((value) => !value)}
            hitSlop={COMPACT_HIT_SLOP}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: rememberMe }}
            accessibilityLabel="Manter conectado"
            role="checkbox"
            aria-checked={rememberMe}
          >
            <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
              {rememberMe && <Ionicons name="checkmark" size={13} color={ticketColors.accentText} />}
            </View>
            <Text style={styles.rememberLabel}>Manter conectado</Text>
          </Pressable>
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
          role="checkbox"
          aria-checked={acceptedPolicy}
        >
          <View style={[styles.checkbox, acceptedPolicy && styles.checkboxChecked]}>
            {acceptedPolicy && <Ionicons name="checkmark" size={13} color={ticketColors.accentText} />}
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
          styles.submitButtonWrap,
          submitDisabled && styles.submitButtonDisabled,
          pressed && !submitDisabled && styles.pressed,
        ]}
        onPress={handleSubmit}
        disabled={submitDisabled}
        accessibilityRole="button"
        accessibilityLabel={mode === "login" ? "Entrar" : "Criar conta"}
        accessibilityState={{ disabled: submitDisabled, busy: submitting }}
      >
        <LinearGradient
          colors={["#FFE9A8", ticketColors.accentAlt]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.submitButton}
        >
          {submitting ? (
            <ActivityIndicator color={ticketColors.textPrimary} />
          ) : (
            <>
              <Text style={styles.submitLabel}>{mode === "login" ? "Entrar" : "Criar conta"}</Text>
              <Ionicons name="arrow-forward" size={18} color={ticketColors.textPrimary} />
            </>
          )}
        </LinearGradient>
      </Pressable>

      <View style={styles.footer}>
        {mode === "login" ? (
          <Pressable onPress={() => switchMode("register")} hitSlop={COMPACT_HIT_SLOP} accessibilityRole="link">
            <Text style={styles.footerLink}>
              Novo por aqui? <Text style={styles.footerLinkAccent}>Criar conta</Text>
            </Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => switchMode("login")} hitSlop={COMPACT_HIT_SLOP} accessibilityRole="link">
            <Text style={styles.footerLink}>
              Já tem conta? <Text style={styles.footerLinkAccent}>Entrar</Text>
            </Text>
          </Pressable>
        )}
        <Text style={styles.footerLegal}>
          Ao continuar, você concorda com nossa{" "}
          <Text style={styles.footerLegalLink} onPress={() => router.push("/privacy-policy")}>
            Política de Privacidade
          </Text>
          .
        </Text>
      </View>
    </>
  );

  const content = isDesktop ? (
    <View style={styles.desktopContentWrap}>
      <View style={styles.desktopLeft}>{heroBlock("desktop")}</View>
      <View style={styles.desktopRight}>
        <View style={[styles.desktopCard, cardShadow]}>
          <ScrollView
            contentContainerStyle={[styles.cardScroll, { paddingBottom: Math.max(20, insets.bottom + 12) }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {formContent}
          </ScrollView>
        </View>
      </View>
    </View>
  ) : isTablet ? (
    <View style={styles.tabletRoot}>
      <View style={[styles.tabletCard, cardShadow]}>
        <ScrollView
          contentContainerStyle={[styles.cardScroll, { paddingBottom: Math.max(20, insets.bottom + 12) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {heroBlock("tablet")}
          {formContent}
        </ScrollView>
      </View>
    </View>
  ) : (
    <View style={styles.mobileRoot}>
      <View style={styles.mobileHero}>{heroBlock("mobile")}</View>
      <View style={[styles.mobileCard, cardShadow]}>
        <ScrollView
          contentContainerStyle={[styles.cardScroll, styles.cardScrollMobile, { paddingBottom: Math.max(16, insets.bottom + 10) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {formContent}
        </ScrollView>
      </View>
    </View>
  );

  return (
    <PageBackground style={styles.page}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flexFill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {topBar}
        {content}
      </KeyboardAvoidingView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  flexFill: {
    flex: 1,
  },
  pressed: {
    opacity: 0.85,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 6,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  brandName: {
    fontSize: 14.5,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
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
    fontFamily: fontFamily("bold"),
    color: ticketColors.textMuted,
  },
  // --- hero (texto + ticket ilustrado) ---
  heroTextGroup: {
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  eyebrow: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
    letterSpacing: 2.5,
    color: ticketColors.link,
  },
  heroTitle: {
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
  },
  heroSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
    maxWidth: 320,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-start",
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: ticketColors.greenBg,
    borderWidth: 1,
    borderColor: "rgba(22, 163, 74, 0.25)",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ticketColors.green,
  },
  statusLabel: {
    fontSize: 10,
    fontFamily: fontFamily("bold"),
    letterSpacing: 1,
    color: ticketColors.greenStrong,
  },
  heroRowMobile: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
  },
  heroRowTablet: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 20,
    paddingHorizontal: 28,
    paddingTop: 24,
    paddingBottom: 20,
  },
  heroBlockDesktop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 56,
    gap: 22,
  },
  heroTicketDesktopWrap: {
    marginTop: 4,
  },
  // --- cartão de login (todas as variantes) ---
  mobileRoot: {
    flex: 1,
  },
  mobileHero: {
    paddingTop: 4,
    paddingBottom: 14,
  },
  mobileCard: {
    flex: 1,
    backgroundColor: ticketColors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: ticketColors.line,
  },
  tabletRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  tabletCard: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "100%",
    backgroundColor: ticketColors.card,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: ticketColors.line,
    overflow: "hidden",
  },
  desktopContentWrap: {
    flex: 1,
    flexDirection: "row",
    width: "100%",
    maxWidth: ULTRAWIDE_MAX_WIDTH,
    alignSelf: "center",
  },
  desktopLeft: {
    flex: 1.1,
  },
  desktopRight: {
    flex: 0.9,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  desktopCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "100%",
    backgroundColor: ticketColors.card,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: ticketColors.line,
    overflow: "hidden",
  },
  cardScroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 22,
    gap: 10,
  },
  cardScrollMobile: {
    paddingTop: 16,
  },
  // --- botão Google ---
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 48,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: ticketColors.card,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  googleLabel: {
    fontSize: 15,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: ticketColors.inputBorder,
  },
  dividerLabel: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
    letterSpacing: 1.5,
    color: ticketColors.textFaint,
  },
  // --- campos ---
  field: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    minHeight: 44,
  },
  inputWrapperFocused: {
    backgroundColor: ticketColors.card,
    borderColor: ticketColors.accentAlt,
    shadowColor: ticketColors.accentAlt,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 2,
  },
  inputWrapperError: {
    borderColor: ticketColors.danger,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: ticketColors.textPrimary,
    // Remove o contorno de foco padrão do navegador — o anel dourado de
    // inputWrapperFocused já indica o campo ativo, sem precisar dos dois.
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null),
  },
  fieldError: {
    fontSize: 12,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.danger,
  },
  rowLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    borderColor: ticketColors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
  rememberLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textMuted,
  },
  policyLink: {
    color: ticketColors.link,
    textDecorationLine: "underline",
  },
  forgotLabel: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: ticketColors.link,
  },
  generalError: {
    fontSize: 12.5,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.danger,
    textAlign: "center",
  },
  submitButtonWrap: {
    borderRadius: 14,
    overflow: "hidden",
    minHeight: 44,
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
  },
  submitButtonDisabled: {
    opacity: 0.45,
  },
  submitLabel: {
    fontSize: 15.5,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
  },
  footer: {
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  footerLink: {
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textMuted,
  },
  footerLinkAccent: {
    color: ticketColors.link,
    fontFamily: fontFamily("extrabold"),
  },
  footerLegal: {
    fontSize: 11,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textFaint,
    textAlign: "center",
  },
  footerLegalLink: {
    textDecorationLine: "underline",
    color: ticketColors.textFaint,
  },
});
