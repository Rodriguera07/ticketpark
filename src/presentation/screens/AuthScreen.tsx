import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  GestureResponderEvent,
  KeyboardAvoidingView,
  NativeSyntheticEvent,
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
import { BlurView } from "expo-blur";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { useGoogleSignIn } from "@/presentation/hooks/useGoogleSignIn";
import { useReducedMotion } from "@/presentation/hooks/useReducedMotion";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { GoogleGlyph } from "@/presentation/components/GoogleGlyph";
import { PageBackground } from "@/presentation/components/PageBackground";
import { LotMap3D, LotSpot } from "@/presentation/components/ui/LotMap3D";
import { ThermalReceipt } from "@/presentation/components/ui/ThermalReceipt";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { showAlert } from "@/shared/utils/alert";
import { openSupportWhatsApp } from "@/shared/utils/support";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";

type Mode = "login" | "register";
type HeroVariant = "mobile" | "tablet" | "desktop";

// Breakpoints desta tela (independentes de plataforma — se um tablet Android
// nativo abrir com 1024px de largura, ganha o mesmo layout de 2 colunas que
// a web larga).
const TABLET_BREAKPOINT = 640;
const DESKTOP_BREAKPOINT = 1024;
const ULTRAWIDE_MAX_WIDTH = 1280;

const HERO_TITLE_SIZE: Record<HeroVariant, number> = { mobile: 28, tablet: 38, desktop: 44 };
const HERO_TITLE_LINE_HEIGHT: Record<HeroVariant, number> = { mobile: 32, tablet: 42, desktop: 48 };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Toque mínimo de 44x44 em linhas compactas (checkbox, "Esqueci a senha")
// sem precisar reservar 44px de altura visual — a área de toque cresce via
// hitSlop, a altura do layout fica no tamanho real do conteúdo.
const COMPACT_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

const HERO_FEATURES: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: "car-sport-outline", label: "Entrada rápida pela placa" },
  { icon: "time-outline", label: "Cobrança por hora ou período, por veículo" },
  { icon: "print-outline", label: "Comprovante na bobina térmica" },
  { icon: "bar-chart-outline", label: "Relatórios prontos pra fechar o caixa" },
];

// Padrão decorativo fixo (não são dados reais) só pra ilustrar o hero —
// mesma ideia da referência: ocupação de exemplo, sem ligar em nenhum ticket
// de verdade. `INCOMING_SPOT_INDEX` fica vazia e destacada de propósito: é a
// vaga onde o carro animado (ver `incomingSpot` do LotMap3D) entra e
// estaciona em loop.
const INCOMING_SPOT_INDEX = 20;

const DEMO_SPOTS: LotSpot[] = Array.from({ length: 32 }, (_, index) => {
  const occupiedIndexes = new Set([1, 2, 5, 8, 9, 13, 14, 15, 18, 22, 25, 26]);
  const motoIndexes = new Set([5, 15, 25]);
  const newIndex = 18;
  return {
    key: index,
    occupied: occupiedIndexes.has(index),
    vehicleType: motoIndexes.has(index) ? "motorcycle" : "car",
    isNew: index === newIndex,
    selected: index === INCOMING_SPOT_INDEX,
  };
});

/** Mini-ticket flutuante (comprovante de exemplo) — decorativo, sem dado real. */
function FloatingReceipt() {
  return (
    <ThermalReceipt width={168} height={108} style={styles.floatingReceiptShadow}>
      <View style={styles.floatingReceiptContent}>
        <Text style={styles.floatingReceiptPlate}>GTP2D26</Text>
        <Text style={styles.floatingReceiptLine}>VAGA B-07</Text>
        <Text style={styles.floatingReceiptMeta}>Carro · comprovante impresso</Text>
      </View>
    </ThermalReceipt>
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
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | "confirm" | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  // Parallax do mouse (só web/desktop) — não usa setState porque dispararia
  // em cada pixel de movimento; .setValue() em Animated não re-renderiza o
  // componente React, só atualiza o driver nativo/CSS do transform.
  const parallaxX = useRef(new Animated.Value(0)).current;
  const parallaxY = useRef(new Animated.Value(0)).current;
  const heroSize = useRef({ width: 0, height: 0 });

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

  // Parallax é só enhancement de web (mouse) — em native não existe "hover",
  // os handlers abaixo nunca disparam lá, então o hero native fica estático.
  const handleHeroLayout = useCallback((event: { nativeEvent: { layout: { width: number; height: number } } }) => {
    heroSize.current = { width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height };
  }, []);

  const handleHeroMouseMove = useCallback(
    (event: NativeSyntheticEvent<{ pageX: number; pageY: number; locationX?: number; locationY?: number }> & GestureResponderEvent) => {
      if (reducedMotion || Platform.OS !== "web") return;
      const { width: w, height: h } = heroSize.current;
      if (!w || !h) return;
      const x = (event.nativeEvent as unknown as { offsetX?: number; locationX?: number }).offsetX ?? event.nativeEvent.locationX ?? 0;
      const y = (event.nativeEvent as unknown as { offsetY?: number; locationY?: number }).offsetY ?? event.nativeEvent.locationY ?? 0;
      const nx = x / w - 0.5;
      const ny = y / h - 0.5;
      parallaxX.setValue(Math.max(-5, Math.min(5, nx * 10)));
      parallaxY.setValue(Math.max(-4, Math.min(4, ny * -8)));
    },
    [reducedMotion, parallaxX, parallaxY]
  );

  const handleHeroMouseLeave = useCallback(() => {
    Animated.parallel([
      Animated.timing(parallaxX, { toValue: 0, duration: 400, useNativeDriver: true }),
      Animated.timing(parallaxY, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [parallaxX, parallaxY]);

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
        <Text style={styles.heroSubtitle}>
          Registre a entrada pela placa, deixe o sistema calcular a cobrança por hora ou por período e imprima o
          comprovante na bobina térmica. Acompanhe o pátio ao vivo e feche o caixa com relatórios prontos.
        </Text>

        <View style={styles.featureList}>
          {HERO_FEATURES.map((feature) => (
            <View key={feature.label} style={styles.featureRow}>
              <View style={styles.featureIcon}>
                <Ionicons name={feature.icon} size={14} color={ticketColors.accentAlt} />
              </View>
              <Text style={styles.featureLabel}>{feature.label}</Text>
            </View>
          ))}
        </View>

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

    if (variant !== "desktop") {
      return (
        <View style={variant === "tablet" ? styles.heroRowTablet : styles.heroRowMobile}>
          {textGroup}
        </View>
      );
    }

    return (
      <View
        style={styles.heroBlockDesktop}
        onLayout={handleHeroLayout}
        // @ts-expect-error — evento de mouse só existe na build web (react-native-web repassa pro DOM).
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
      >
        {textGroup}

        <View style={styles.sceneContainer}>
          <Animated.View
            style={[
              styles.sceneWrap,
              {
                transform: [
                  { perspective: 1300 },
                  { rotateX: parallaxY.interpolate({ inputRange: [-4, 4], outputRange: ["4deg", "-4deg"] }) },
                  { rotateZ: parallaxX.interpolate({ inputRange: [-5, 5], outputRange: ["-4deg", "4deg"] }) },
                ],
              },
            ]}
          >
            <LotMap3D
              columns={8}
              spots={DEMO_SPOTS}
              tilt={{ rotateXDeg: 56, rotateZDeg: -36 }}
              incomingSpot={{ key: INCOMING_SPOT_INDEX, vehicleType: "car" }}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.floatingReceiptWrap,
              {
                transform: [
                  { rotate: "-6deg" },
                  { translateX: Animated.multiply(parallaxX, -1.4) },
                  { translateY: Animated.multiply(parallaxY, 1.4) },
                  {
                    translateY: floatAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }),
                  },
                ],
              },
            ]}
          >
            <FloatingReceipt />
          </Animated.View>
        </View>

        <View style={styles.glassChip}>
          <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFillObject} />
          <View style={styles.glassChipIcon}>
            <Ionicons name="print-outline" size={16} color={ticketColors.accentAlt} />
          </View>
          <View style={styles.flexShrink}>
            <Text style={styles.glassChipTitle}>Comprovante na hora</Text>
            <Text style={styles.glassChipSubtitle}>Impresso na bobina térmica ao dar entrada</Text>
          </View>
        </View>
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
        <View style={[styles.rowLine, styles.rowLineEnd]}>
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
          colors={[ticketColors.accentGradientStart, ticketColors.accentGradientMid, ticketColors.accentGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.submitButton}
        >
          {submitting ? (
            <ActivityIndicator color={ticketColors.accentText} />
          ) : (
            <>
              <Text style={styles.submitLabel}>{mode === "login" ? "Entrar no painel" : "Criar conta"}</Text>
              <Ionicons name="arrow-forward" size={18} color={ticketColors.accentText} />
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

  // No mobile/tablet o hero já mostra "ACESSO AO PÁTIO"/"Bem-vindo de volta"
  // acima do card (empilhados na mesma coluna) — repetir o mesmo título
  // dentro do card logo em seguida seria redundante. No desktop as duas
  // colunas ficam lado a lado, então o card precisa do seu próprio título.
  const loginCard = (extraStyle: object, showHeader: boolean) => (
    <View style={[styles.glassCardWrap, extraStyle]}>
      <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFillObject} />
      <View style={styles.glassCardTint} />
      {showHeader && (
        <>
          {mode === "login" && (
            <View style={styles.cardEyebrowRow}>
              <Text style={styles.cardEyebrow}>ACESSO AO PÁTIO</Text>
            </View>
          )}
          <Text style={styles.cardTitle}>Bem-vindo de volta</Text>
        </>
      )}
      <Text style={styles.cardSubtitle}>
        {mode === "login" ? "Entre com sua conta pra continuar." : "Crie sua conta pra começar a usar o painel."}
      </Text>
      {formContent}
    </View>
  );

  const content = isDesktop ? (
    <View style={styles.desktopContentWrap}>
      <View style={styles.desktopLeft}>{heroBlock("desktop")}</View>
      <View style={styles.desktopRight}>
        <ScrollView
          contentContainerStyle={[styles.cardScrollOuter, { paddingBottom: Math.max(20, insets.bottom + 12) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {loginCard(styles.desktopCard, true)}
        </ScrollView>
      </View>
    </View>
  ) : isTablet ? (
    <View style={styles.tabletRoot}>
      <ScrollView
        contentContainerStyle={[styles.cardScrollOuter, { paddingBottom: Math.max(20, insets.bottom + 12) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {heroBlock("tablet")}
        {loginCard(styles.tabletCard, false)}
      </ScrollView>
    </View>
  ) : (
    <View style={styles.mobileRoot}>
      <View style={styles.mobileHero}>{heroBlock("mobile")}</View>
      <ScrollView
        contentContainerStyle={[styles.cardScrollOuter, styles.cardScrollMobile, { paddingBottom: Math.max(16, insets.bottom + 10) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {loginCard(styles.mobileCard, false)}
      </ScrollView>
    </View>
  );

  return (
    <PageBackground style={styles.page}>
      <StatusBar style="light" />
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
  flexShrink: {
    flexShrink: 1,
    minWidth: 0,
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
    fontSize: 15,
    fontFamily: titleFont("bold"),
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
    fontFamily: bodyFont("bold"),
    color: ticketColors.textMuted,
  },
  // --- hero (texto + cena do pátio) ---
  heroTextGroup: {
    gap: 8,
    flexShrink: 1,
    minWidth: 0,
  },
  eyebrow: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    letterSpacing: 2.5,
    color: ticketColors.accentAlt,
  },
  heroTitle: {
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    maxWidth: 400,
  },
  featureList: {
    gap: 9,
    marginTop: 4,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  featureIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.accentMuted,
  },
  featureLabel: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
    flexShrink: 1,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: ticketColors.greenBg,
    borderWidth: 1,
    borderColor: "#34D3993F",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ticketColors.green,
  },
  statusLabel: {
    fontSize: 10,
    fontFamily: monoFont("semibold"),
    letterSpacing: 1,
    color: ticketColors.greenStrong,
  },
  heroRowMobile: {
    paddingHorizontal: 20,
  },
  heroRowTablet: {
    paddingHorizontal: 28,
    paddingTop: 24,
    paddingBottom: 20,
  },
  heroBlockDesktop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 56,
    gap: 24,
    position: "relative",
  },
  // Envolve a cena e o cupom flutuante juntos — o cupom é posicionado
  // `absolute` relativo a ESTE container (não mais ao heroBlockDesktop
  // inteiro), pra ficar sempre "grudado" no canto da ilustração do pátio,
  // não importa a altura do bloco de texto ao lado (antes, com `top`
  // relativo ao bloco inteiro, o cupom acabava caindo em cima do título em
  // larguras de desktop mais estreitas).
  sceneContainer: {
    marginTop: 8,
    maxWidth: 480,
    position: "relative",
  },
  sceneWrap: {
    width: "100%",
  },
  floatingReceiptWrap: {
    position: "absolute",
    right: -16,
    top: -34,
  },
  floatingReceiptShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 8,
  },
  floatingReceiptContent: {
    paddingTop: 14,
    paddingHorizontal: 14,
    gap: 3,
  },
  floatingReceiptPlate: {
    fontSize: 17,
    fontFamily: monoFont("semibold"),
    color: "#0B0F17",
    letterSpacing: 1,
  },
  floatingReceiptLine: {
    fontSize: 11,
    fontFamily: monoFont("medium"),
    color: "#4A5568",
  },
  floatingReceiptMeta: {
    fontSize: 10,
    fontFamily: bodyFont("medium"),
    color: "#7A869A",
  },
  glassChip: {
    position: "absolute",
    left: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: 260,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    overflow: "hidden",
  },
  glassChipIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.accentMuted,
  },
  glassChipTitle: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  glassChipSubtitle: {
    fontSize: 11,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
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
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  tabletRoot: {
    flex: 1,
  },
  tabletCard: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    borderRadius: 28,
  },
  desktopContentWrap: {
    flex: 1,
    flexDirection: "row",
    width: "100%",
    maxWidth: ULTRAWIDE_MAX_WIDTH,
    alignSelf: "center",
  },
  desktopLeft: {
    flex: 1.15,
  },
  desktopRight: {
    flex: 0.85,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  desktopCard: {
    width: "100%",
    maxWidth: 440,
    borderRadius: 28,
  },
  cardScrollOuter: {
    flexGrow: 1,
    justifyContent: "center",
  },
  cardScrollMobile: {
    paddingTop: 0,
  },
  glassCardWrap: {
    padding: 28,
    gap: 12,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    overflow: "hidden",
  },
  glassCardTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#141B2A99",
  },
  cardEyebrowRow: {
    flexDirection: "row",
  },
  cardEyebrow: {
    fontSize: 11,
    fontFamily: monoFont("semibold"),
    letterSpacing: 2.5,
    color: ticketColors.accentAlt,
  },
  cardTitle: {
    fontSize: 24,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
    marginTop: -2,
  },
  cardSubtitle: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    marginBottom: 6,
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
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  googleLabel: {
    fontSize: 15,
    fontFamily: bodyFont("bold"),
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
    fontFamily: monoFont("medium"),
    letterSpacing: 1.5,
    color: ticketColors.textFaint,
  },
  // --- campos ---
  field: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    minHeight: 44,
  },
  inputWrapperFocused: {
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
    fontSize: 17,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textPrimary,
    // Remove o contorno de foco padrão do navegador — o anel dourado de
    // inputWrapperFocused já indica o campo ativo, sem precisar dos dois.
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null),
  },
  fieldError: {
    fontSize: 12,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.danger,
  },
  rowLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowLineEnd: {
    justifyContent: "flex-end",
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
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  policyLink: {
    color: ticketColors.link,
    textDecorationLine: "underline",
  },
  forgotLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.link,
  },
  generalError: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.danger,
    textAlign: "center",
  },
  submitButtonWrap: {
    borderRadius: 14,
    overflow: "hidden",
    minHeight: 44,
    shadowColor: "#FF8A3D",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 4,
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
    fontFamily: titleFont("bold"),
    color: ticketColors.accentText,
  },
  footer: {
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  footerLink: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  footerLinkAccent: {
    color: ticketColors.link,
    fontFamily: titleFont("bold"),
  },
  footerLegal: {
    fontSize: 11,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
    textAlign: "center",
  },
  footerLegalLink: {
    textDecorationLine: "underline",
    color: ticketColors.textFaint,
  },
});
