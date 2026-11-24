import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { useGoogleSignIn } from "@/presentation/hooks/useGoogleSignIn";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { gradients, ink, ticketColors } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";
import { APP_NAME, WEB_NARROW_BREAKPOINT } from "@/shared/constants/app";
import { showAlert } from "@/shared/utils/alert";
import {
  BiometricKind,
  clearQuickLoginCredentials,
  getBiometricKind,
  getLastEmail,
  getQuickLoginEmail,
  isBiometricAvailable,
  isQuickLoginSupported,
  saveQuickLoginCredentials,
  setLastEmail,
  unlockQuickLoginCredentials,
} from "@/data/services/quickLogin";

type Mode = "login" | "register";
type FieldName = "email" | "password" | "confirm";

const HERO_GRADIENT = ["#14161B", "#232A38", "#4A3512"] as const;

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; title: string; description: string }[] = [
  { icon: "enter-outline", title: "Entradas e saídas", description: "Registre cada veículo em poucos toques." },
  { icon: "print-outline", title: "Tickets e cobranças", description: "Impressão e pagamento na saída, sem fila." },
  { icon: "stats-chart-outline", title: "Faturamento ao vivo", description: "Acompanhe o caixa do dia de qualquer lugar." },
];

function biometricLabel(kind: BiometricKind, available: boolean): { icon: keyof typeof Ionicons.glyphMap; text: string } {
  if (!available) return { icon: "log-in-outline", text: "Entrar com 1 toque" };
  if (kind === "face") return { icon: "scan-outline", text: "Entrar com o rosto" };
  if (kind === "fingerprint") return { icon: "finger-print-outline", text: "Entrar com a digital" };
  return { icon: "lock-open-outline", text: "Entrar com desbloqueio do aparelho" };
}

export function AuthScreen() {
  const { login, register, loginWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isWide = width >= WEB_NARROW_BREAKPOINT;
  // Telas baixas (maquininha Cielo Smart ~5", celulares pequenos, janela web
  // curta) ganham um layout compacto: topo menor, menos espaçamento.
  const compact = !isWide && (height < 700 || width < 340);

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saveLogin, setSaveLogin] = useState(true);
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [focusedField, setFocusedField] = useState<FieldName | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login rápido: só existe no app nativo com biometria/PIN configurado.
  const [quickSupported, setQuickSupported] = useState(false);
  const [quickEmail, setQuickEmail] = useState<string | null>(null);
  const [biometricKind, setBiometricKind] = useState<BiometricKind>("generic");
  const [biometricOn, setBiometricOn] = useState(false);
  const [showQuickPanel, setShowQuickPanel] = useState(false);
  const autoPrompted = useRef(false);

  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const handleQuickLogin = useCallback(async () => {
    setError(null);
    setQuickSubmitting(true);
    try {
      let creds: Awaited<ReturnType<typeof unlockQuickLoginCredentials>>;
      try {
        creds = await unlockQuickLoginCredentials();
      } catch {
        // Cofre/biometria indisponível: não é problema de senha.
        setError("Não foi possível abrir o login salvo. Entre com sua senha.");
        return;
      }
      if (!creds) {
        // Nativo: o usuário cancelou a biometria — fica na tela, sem barulho.
        // Web: o navegador não devolveu a senha (sem gerenciador de senhas ou
        // credencial apagada) — sem este aviso o toque parecia "não fazer nada".
        if (Platform.OS === "web") {
          setEmail((current) => current || quickEmail || "");
          setShowQuickPanel(false);
          setError("Este navegador não tem a senha salva. Digite sua senha para entrar.");
        }
        return;
      }

      try {
        await login(creds.email, creds.password);
      } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if (/incorret/i.test(message)) {
          // Senha salva ficou velha (foi trocada em outro aparelho). Esquece o
          // login rápido na hora: senão cada abertura do app contaria mais
          // uma tentativa errada e a conta seria bloqueada por 5 minutos.
          await clearQuickLoginCredentials();
          setQuickEmail(null);
          setShowQuickPanel(false);
          setEmail(creds.email);
          setPassword("");
          setError("A senha salva não vale mais. Entre com a senha atual para ativar o login rápido de novo.");
        } else {
          // Sem internet, servidor fora, conta bloqueada...: mantém o login rápido salvo.
          setError(message || "Não foi possível entrar. Tente novamente.");
        }
      }
    } finally {
      setQuickSubmitting(false);
    }
  }, [login, quickEmail]);

  // Carrega o estado do login rápido e o último e-mail ao abrir a tela.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [supported, savedEmail, lastEmail] = await Promise.all([
        isQuickLoginSupported(),
        getQuickLoginEmail(),
        getLastEmail().catch(() => ""),
      ]);
      if (cancelled) return;
      setQuickSupported(supported);
      if (lastEmail) setEmail(lastEmail);
      if (supported && savedEmail) {
        setQuickEmail(savedEmail);
        setShowQuickPanel(true);
        const [kind, bioOn] = await Promise.all([getBiometricKind(), isBiometricAvailable()]);
        if (cancelled) return;
        setBiometricKind(kind);
        setBiometricOn(bioOn);
        if (!cancelled && bioOn && !autoPrompted.current) {
          autoPrompted.current = true;
          handleQuickLogin();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handleQuickLogin]);

  const handleGoogleSuccess = useCallback(
    async (googleIdToken: string) => {
      setError(null);
      setGoogleSubmitting(true);
      try {
        await loginWithGoogle(googleIdToken);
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
    setAcceptedPolicy(false);
  }

  async function forgetQuickLogin() {
    await clearQuickLoginCredentials();
    setQuickEmail(null);
    setShowQuickPanel(false);
  }

  function useAnotherAccount() {
    setShowQuickPanel(false);
    setError(null);
    setPassword("");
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
    if (mode === "register" && !acceptedPolicy) {
      setError("Você precisa aceitar a Política de Privacidade para criar uma conta.");
      return;
    }

    setSubmitting(true);
    try {
      const cleanEmail = email.trim();
      if (mode === "login") {
        await login(cleanEmail, password);
      } else {
        await register(cleanEmail, password);
      }
      // Login ok: lembra o e-mail e (se escolhido) guarda a senha no cofre do
      // aparelho — ela só sai de lá depois da biometria.
      await setLastEmail(cleanEmail).catch(() => undefined);
      if (quickSupported) {
        if (saveLogin) {
          await saveQuickLoginCredentials({ email: cleanEmail, password }).catch(() => undefined);
        } else {
          await clearQuickLoginCredentials();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível continuar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  const bio = biometricLabel(biometricKind, biometricOn);
  const busy = submitting || googleSubmitting || quickSubmitting;

  // ---------- Blocos ----------

  const brandRow = (
    <View style={styles.brandRow}>
      <BrandLogo size={44} />
      <Text style={styles.wordmark}>
        Go <Text style={styles.wordmarkSoft}>Ticket Park</Text>
      </Text>
    </View>
  );

  const quickPanel = (
    <View style={styles.quickPanel}>
      <View style={styles.avatar}>
        <Text style={styles.avatarLetter}>{(quickEmail ?? "?").charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={styles.quickTitle}>Que bom te ver de novo</Text>
      <Text style={styles.quickEmail} numberOfLines={1}>
        {quickEmail}
      </Text>

      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, styles.quickButton]}
        onPress={handleQuickLogin}
        disabled={busy}
      >
        <LinearGradient colors={gradients.signal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {quickSubmitting ? (
          <ActivityIndicator color={ink} />
        ) : (
          <>
            <Ionicons name={bio.icon} size={22} color={ink} />
            <Text style={styles.primaryLabel}>{bio.text}</Text>
          </>
        )}
      </Pressable>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.quickLinks}>
        <Pressable onPress={useAnotherAccount} hitSlop={8}>
          <Text style={styles.linkText}>Usar senha ou outra conta</Text>
        </Pressable>
        <Pressable onPress={forgetQuickLogin} hitSlop={8}>
          <Text style={styles.mutedLink}>Esquecer login salvo</Text>
        </Pressable>
      </View>
    </View>
  );

  const renderField = (config: {
    name: FieldName;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
    secure?: boolean;
    inputRef?: React.RefObject<TextInput | null>;
    onSubmitEditing?: () => void;
    returnKeyType?: "next" | "done";
    email?: boolean;
    current?: boolean;
    trailing?: React.ReactNode;
  }) => (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{config.label}</Text>
      <View style={[styles.inputWrapper, focusedField === config.name && styles.inputWrapperFocused]}>
        <Ionicons
          name={config.icon}
          size={18}
          color={focusedField === config.name ? ticketColors.accent : ticketColors.textFaint}
        />
        <TextInput
          ref={config.inputRef}
          value={config.value}
          onChangeText={config.onChange}
          placeholder={config.placeholder}
          placeholderTextColor={ticketColors.textFaint}
          secureTextEntry={config.secure}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={config.email ? "email-address" : "default"}
          autoComplete={config.email ? "email" : config.current ? "current-password" : "new-password"}
          textContentType={config.email ? "emailAddress" : config.current ? "password" : "newPassword"}
          returnKeyType={config.returnKeyType}
          onSubmitEditing={config.onSubmitEditing}
          blurOnSubmit={config.returnKeyType === "done"}
          onFocus={() => setFocusedField(config.name)}
          onBlur={() => setFocusedField(null)}
          style={styles.input}
        />
        {config.trailing}
      </View>
    </View>
  );

  const formBlock = (
    <View style={styles.formBlock}>
      <View style={styles.segment}>
        {(["login", "register"] as const).map((m) => (
          <Pressable
            key={m}
            style={[styles.segmentItem, mode === m && styles.segmentItemActive]}
            onPress={() => switchMode(m)}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === m }}
          >
            <Text style={[styles.segmentLabel, mode === m && styles.segmentLabelActive]}>
              {m === "login" ? "Entrar" : "Criar conta"}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.heading}>
        <Text style={styles.title}>{mode === "login" ? "Bem-vindo de volta" : "Comece agora"}</Text>
        <Text style={styles.subtitle}>
          {mode === "login" ? "Entre para gerenciar o seu pátio." : "Crie sua conta e organize o seu estacionamento."}
        </Text>
      </View>

      {renderField({
        name: "email",
        label: "E-mail",
        icon: "mail-outline",
        value: email,
        onChange: setEmail,
        placeholder: "voce@email.com",
        email: true,
        returnKeyType: "next",
        onSubmitEditing: () => passwordRef.current?.focus(),
      })}

      {renderField({
        name: "password",
        label: "Senha",
        icon: "lock-closed-outline",
        value: password,
        onChange: setPassword,
        placeholder: "••••••••",
        secure: !showPassword,
        inputRef: passwordRef,
        current: mode === "login",
        returnKeyType: mode === "login" ? "done" : "next",
        onSubmitEditing: mode === "login" ? handleSubmit : () => confirmRef.current?.focus(),
        trailing: (
          <Pressable
            onPress={() => setShowPassword((v) => !v)}
            hitSlop={10}
            accessibilityLabel={showPassword ? "Ocultar senha" : "Mostrar senha"}
          >
            <Ionicons
              name={showPassword ? "eye-off-outline" : "eye-outline"}
              size={19}
              color={ticketColors.textMuted}
            />
          </Pressable>
        ),
      })}

      {mode === "register" &&
        renderField({
          name: "confirm",
          label: "Confirmar senha",
          icon: "shield-checkmark-outline",
          value: confirmPassword,
          onChange: setConfirmPassword,
          placeholder: "••••••••",
          secure: !showPassword,
          inputRef: confirmRef,
          returnKeyType: "done",
          onSubmitEditing: handleSubmit,
        })}

      {mode === "login" ? (
        <View style={styles.optionsRow}>
          <Pressable style={styles.checkRow} onPress={() => setSaveLogin((v) => !v)} hitSlop={6}>
            <View style={[styles.checkbox, saveLogin && styles.checkboxChecked]}>
              {saveLogin && <Ionicons name="checkmark" size={13} color={ticketColors.accentText} />}
            </View>
            <Text style={styles.checkText}>{quickSupported ? "Salvar para login rápido" : "Lembrar meu e-mail"}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/forgot-password")} hitSlop={6}>
            <Text style={styles.linkText}>Esqueci a senha</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable style={styles.checkRow} onPress={() => setAcceptedPolicy((v) => !v)} hitSlop={6}>
          <View style={[styles.checkbox, acceptedPolicy && styles.checkboxChecked]}>
            {acceptedPolicy && <Ionicons name="checkmark" size={13} color={ticketColors.accentText} />}
          </View>
          <Text style={[styles.checkText, styles.flex]}>
            Li e aceito a{" "}
            <Text style={styles.inlineLink} onPress={() => router.push("/privacy-policy")}>
              Política de Privacidade
            </Text>
          </Text>
        </Pressable>
      )}

      {mode === "login" && quickSupported && saveLogin && (
        <View style={styles.hintRow}>
          <Ionicons name="shield-checkmark-outline" size={14} color={ticketColors.green} />
          <Text style={styles.hintText}>
            {Platform.OS === "web"
              ? "O navegador guarda sua senha com segurança. Use só em computadores seus."
              : biometricOn
                ? "Seus dados ficam criptografados no aparelho e só abrem com biometria ou PIN."
                : "Seus dados ficam criptografados neste aparelho. Use só em aparelhos seus."}
          </Text>
        </View>
      )}

      {error && (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={16} color={ticketColors.danger} />
          <Text style={styles.errorBoxText}>{error}</Text>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, busy && styles.disabled]}
        onPress={handleSubmit}
        disabled={busy}
      >
        <LinearGradient colors={gradients.signal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {submitting ? (
          <ActivityIndicator color={ink} />
        ) : (
          <Text style={styles.primaryLabel}>{mode === "login" ? "Entrar" : "Criar conta"}</Text>
        )}
      </Pressable>

      <View style={styles.orRow}>
        <View style={styles.orLine} />
        <Text style={styles.orText}>ou</Text>
        <View style={styles.orLine} />
      </View>

      <Pressable
        style={({ pressed }) => [styles.googleButton, pressed && styles.pressed, busy && styles.disabled]}
        onPress={handleGooglePress}
        disabled={busy}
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

      {quickEmail && quickSupported && !showQuickPanel && (
        <Pressable style={styles.backToQuick} onPress={() => setShowQuickPanel(true)} hitSlop={8}>
          <Ionicons name={bio.icon} size={16} color={ticketColors.accent} />
          <Text style={styles.linkText}>Voltar ao login rápido</Text>
        </Pressable>
      )}
    </View>
  );

  const footer = (light: boolean) => (
    <View style={styles.footer}>
      <View style={styles.trustRow}>
        <Ionicons name="lock-closed-outline" size={13} color={light ? "rgba(255,255,255,0.7)" : ticketColors.textFaint} />
        <Text style={[styles.trustText, light && styles.trustTextLight]}>Conexão segura e dados protegidos</Text>
      </View>
      <Pressable onPress={() => router.push("/privacy-policy")} hitSlop={8}>
        <Text style={[styles.privacyLink, light && styles.privacyLinkLight]}>Política de Privacidade</Text>
      </Pressable>
    </View>
  );

  const content = showQuickPanel && quickSupported ? quickPanel : formBlock;

  // ---------- Layout largo (web/tablet): painel de marca + formulário ----------
  if (isWide) {
    return (
      <View style={styles.wideRoot}>
        <LinearGradient
          colors={HERO_GRADIENT}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.widePanel}
        >
          {brandRow}
          <View style={styles.wideCopy}>
            <Text style={styles.eyebrow}>PAINEL DO OPERADOR</Text>
            <Text style={styles.wideHeadline}>Controle o pátio inteiro em segundos.</Text>
            <Text style={styles.wideDescription}>
              Registre entradas e saídas, gere tickets e cobranças na hora e acompanhe o faturamento do seu
              estacionamento em tempo real.
            </Text>
            <View style={styles.featureList}>
              {FEATURES.map((f) => (
                <View key={f.title} style={styles.featureRow}>
                  <View style={styles.featureIcon}>
                    <Ionicons name={f.icon} size={18} color="#FFFFFF" />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.featureTitle}>{f.title}</Text>
                    <Text style={styles.featureDesc}>{f.description}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
          <Text style={styles.panelFooter}>{APP_NAME.toUpperCase()}</Text>
        </LinearGradient>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.wideFormScroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.wideCard}>{content}</View>
          {footer(false)}
        </ScrollView>
      </View>
    );
  }

  // ---------- Layout mobile: hero em degradê + folha branca ----------
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <LinearGradient colors={HERO_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.flex}>
        <ScrollView
          contentContainerStyle={[styles.mobileScroll, { paddingTop: insets.top + (compact ? 14 : 24) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.mobileHero, compact && styles.mobileHeroCompact]}>
            {brandRow}
            {!compact && (
              <>
                <Text style={styles.mobileHeadline}>Seu pátio sob controle.</Text>
                <Text style={styles.mobileDescription}>Entradas, saídas e cobranças em poucos toques.</Text>
              </>
            )}
          </View>

          <View style={[styles.sheet, compact && styles.sheetCompact, { paddingBottom: insets.bottom + 24 }]}>
            {content}
            {footer(false)}
          </View>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const F = {
  regular: fontFamily("regular"),
  medium: fontFamily("medium"),
  semibold: fontFamily("semibold"),
  bold: fontFamily("bold"),
  extra: fontFamily("extrabold"),
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.7 },

  // Marca
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  wordmark: { fontSize: 20, color: "#FFFFFF", fontFamily: F.extra },
  wordmarkSoft: { color: "rgba(255,255,255,0.78)", fontFamily: F.semibold },

  // Mobile
  mobileScroll: { flexGrow: 1 },
  mobileHero: { paddingHorizontal: 28, paddingBottom: 32, gap: 10 },
  mobileHeadline: { marginTop: 22, fontSize: 30, lineHeight: 36, color: "#FFFFFF", fontFamily: F.extra },
  mobileDescription: { fontSize: 15, lineHeight: 22, color: "rgba(255,255,255,0.8)", fontFamily: F.medium },
  mobileHeroCompact: { paddingBottom: 16, paddingHorizontal: 20 },
  sheetCompact: { paddingHorizontal: 18, paddingTop: 20, gap: 14 },
  sheet: {
    flexGrow: 1,
    backgroundColor: ticketColors.card,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 28,
    gap: 20,
  },

  // Wide
  wideRoot: { flex: 1, flexDirection: "row", backgroundColor: ticketColors.pageBackground },
  widePanel: { flex: 1, maxWidth: 620, padding: 56, justifyContent: "space-between" },
  wideCopy: { gap: 16 },
  eyebrow: { fontSize: 12, letterSpacing: 2, color: "rgba(255,255,255,0.7)", fontFamily: F.bold },
  wideHeadline: { fontSize: 42, lineHeight: 48, color: "#FFFFFF", maxWidth: 460, fontFamily: F.extra },
  wideDescription: { fontSize: 15, lineHeight: 23, color: "rgba(255,255,255,0.8)", maxWidth: 440, fontFamily: F.medium },
  featureList: { gap: 18, marginTop: 14 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: { fontSize: 15, color: "#FFFFFF", fontFamily: F.bold },
  featureDesc: { fontSize: 13, color: "rgba(255,255,255,0.75)", fontFamily: F.medium },
  panelFooter: { fontSize: 11, letterSpacing: 2, color: "rgba(255,255,255,0.55)", fontFamily: F.bold },
  wideFormScroll: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 20 },
  wideCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: ticketColors.card,
    borderRadius: 28,
    padding: 32,
    shadowColor: "#2A2110",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.1,
    shadowRadius: 40,
    elevation: 8,
  },

  // Formulário
  formBlock: { gap: 16 },
  segment: {
    flexDirection: "row",
    backgroundColor: ticketColors.tabTrack,
    borderRadius: 14,
    padding: 4,
  },
  segmentItem: { flex: 1, paddingVertical: 11, borderRadius: 11, alignItems: "center" },
  segmentItemActive: {
    backgroundColor: ticketColors.card,
    shadowColor: "#10182B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  segmentLabel: { fontSize: 14, color: ticketColors.textMuted, fontFamily: F.bold },
  segmentLabelActive: { color: ticketColors.accent },
  heading: { gap: 4, marginTop: 4 },
  title: { fontSize: 24, color: ticketColors.textPrimary, fontFamily: F.extra },
  subtitle: { fontSize: 14, lineHeight: 20, color: ticketColors.textMuted, fontFamily: F.medium },

  field: { gap: 7 },
  fieldLabel: { fontSize: 13, color: ticketColors.textPrimary, fontFamily: F.bold },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.inputBackground,
  },
  inputWrapperFocused: {
    backgroundColor: ticketColors.card,
    borderColor: ticketColors.accent,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: ticketColors.textPrimary,
    fontFamily: F.medium,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null),
  },

  optionsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: { backgroundColor: ticketColors.accent, borderColor: ticketColors.accent },
  checkText: { fontSize: 13, color: ticketColors.textMuted, fontFamily: F.semibold },
  linkText: { fontSize: 13, color: ticketColors.link, fontFamily: F.bold },
  mutedLink: { fontSize: 13, color: ticketColors.textFaint, fontFamily: F.semibold },
  inlineLink: { color: ticketColors.link, textDecorationLine: "underline" },
  hintRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: ticketColors.greenBg,
    borderRadius: 12,
    padding: 10,
  },
  hintText: { flex: 1, fontSize: 12, lineHeight: 17, color: ticketColors.textMuted, fontFamily: F.medium },

  errorBox: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: ticketColors.dangerBg,
    borderRadius: 12,
    padding: 12,
  },
  errorBoxText: { flex: 1, fontSize: 13, lineHeight: 18, color: ticketColors.danger, fontFamily: F.semibold },
  errorText: { fontSize: 13, lineHeight: 18, color: ticketColors.danger, textAlign: "center", fontFamily: F.semibold },

  primaryButton: {
    height: 54,
    borderRadius: 16,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 5,
  },
  primaryLabel: { fontSize: 16, color: ink, fontFamily: F.extra },
  orRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  orLine: { flex: 1, height: 1, backgroundColor: ticketColors.line },
  orText: { fontSize: 12, color: ticketColors.textFaint, fontFamily: F.semibold },
  googleButton: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  googleLabel: { fontSize: 15, color: ticketColors.textPrimary, fontFamily: F.bold },
  backToQuick: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 4 },

  // Painel de login rápido
  quickPanel: { alignItems: "center", gap: 14, paddingVertical: 8 },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: ticketColors.accentMuted,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: ticketColors.card,
    shadowColor: ticketColors.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 4,
  },
  avatarLetter: { fontSize: 32, color: ticketColors.accent, fontFamily: F.extra },
  quickTitle: { fontSize: 22, color: ticketColors.textPrimary, fontFamily: F.extra },
  quickEmail: { fontSize: 14, color: ticketColors.textMuted, fontFamily: F.medium, maxWidth: "100%" },
  quickButton: { alignSelf: "stretch", marginTop: 10 },
  quickLinks: { alignItems: "center", gap: 14, marginTop: 8 },

  // Rodapé
  footer: { alignItems: "center", gap: 10, marginTop: 4 },
  trustRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  trustText: { fontSize: 12, color: ticketColors.textFaint, fontFamily: F.semibold },
  trustTextLight: { color: "rgba(255,255,255,0.7)" },
  privacyLink: { fontSize: 12, color: ticketColors.link, textDecorationLine: "underline", fontFamily: F.semibold },
  privacyLinkLight: { color: "rgba(255,255,255,0.85)" },
});
