import { useEffect } from "react";
import { ActivityIndicator, Platform, StyleSheet, useWindowDimensions, View, ViewStyle } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Stack, useRouter, useSegments } from "expo-router";
import Head from "expo-router/head";
import { StatusBar } from "expo-status-bar";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { useAppFonts } from "@/presentation/theme/fonts";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { APP_NAME, WEB_NARROW_BREAKPOINT } from "@/shared/constants/app";
import { TrialProvider, useTrial } from "@/presentation/contexts/TrialContext";
import { AuthProvider, useAuth } from "@/presentation/contexts/AuthContext";
import { NotificationsProvider } from "@/presentation/contexts/NotificationsContext";

export default function RootLayout() {
  const [fontsLoaded] = useAppFonts();

  if (!fontsLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <BrandLogo size={48} />
        <ActivityIndicator size="large" color={ticketColors.accent} style={styles.loadingSpinner} />
      </View>
    );
  }

  // react-native-screens (usado pelo Stack do expo-router) depende do
  // react-native-gesture-handler para as transições/gestos de navegação.
  // Sem esse root view envolvendo o app inteiro, o touch handling do Android
  // fica instável em builds de produção/standalone (funciona no Expo Go, mas
  // trava a tela — como se vários toques competissem ao mesmo tempo — em APK
  // assinado/Play Console).
  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
      <SafeAreaProvider>
        <AuthProvider>
          <TrialProvider>
            <NotificationsProvider>
              <Head>
                <title>{APP_NAME}</title>
              </Head>
              <RootNavigation />
            </NotificationsProvider>
          </TrialProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigation() {
  const { loading: authLoading, isAuthenticated, needsConsent } = useAuth();
  const { loading: trialLoading, isBlocked } = useTrial();
  const segments = useSegments();
  const router = useRouter();
  const { width } = useWindowDimensions();

  // Na web, o app roda dentro de um "quadro" de celular (para as telas de
  // checkout/bloqueio/etc., desenhadas como um ticket de estacionamento).
  // A área (tabs) é uma exceção total: no painel do pátio a web ganha um
  // layout de dashboard com sidebar (acima do breakpoint), então ali o
  // conteúdo deve ocupar a largura toda — a distinção sidebar/barra de abas
  // é decidida dentro de app/(tabs)/_layout.tsx. A tela de auth é uma
  // exceção parcial: acima do breakpoint vira um layout dividido (painel de
  // marketing + card), mas abaixo dele mantém o "quadro" de celular normal
  // (a própria AuthScreen decide isso internamente com o mesmo breakpoint).
  const isTabsArea = segments[0] === "(tabs)";
  const isWideAuthArea = segments[0] === "auth" && width >= WEB_NARROW_BREAKPOINT;
  const useWideFrame = Platform.OS === "web" && (isTabsArea || isWideAuthArea);
  // A tela de login (mobile) começa com um hero escuro em degradê — ícones
  // da barra de status precisam ser claros ali e escuros no resto do app.
  const onDashboardHome = segments[0] === "(tabs)";
  const lightStatusBar = (segments[0] === "auth" || onDashboardHome) && width < WEB_NARROW_BREAKPOINT;

  useEffect(() => {
    if (authLoading || trialLoading) return;

    const segment = segments[0];

    // Política de privacidade, exclusão de dados e recuperação de senha
    // precisam ficar acessíveis antes do login (a última também é chamada a
    // partir do próprio AuthScreen), sem entrar no fluxo normal de
    // redirecionamento.
    const inPrivacyPolicy = segment === "privacy-policy";
    const inForgotPassword = segment === "forgot-password";
    const inRequestDeletion = segment === "request-deletion";

    if (!isAuthenticated) {
      if (segment !== "auth" && !inPrivacyPolicy && !inForgotPassword && !inRequestDeletion) {
        router.replace("/auth");
      }
      return;
    }

    if (segment === "auth") {
      router.replace("/(tabs)");
      return;
    }

    const inAcceptPolicy = segment === "accept-policy";

    // Sem consentimento registrado (contas antigas, ou contas Google criadas
    // sem passar pelo checkbox de cadastro), o app fica preso na tela de
    // aceite — checado antes até do bloqueio de trial, pois sem aceite o
    // usuário não deve ver mais nada do app.
    if (needsConsent && !inAcceptPolicy && !inPrivacyPolicy) {
      router.replace("/accept-policy");
      return;
    }
    if (!needsConsent && inAcceptPolicy) {
      router.replace("/(tabs)");
      return;
    }

    const inBlockedScreen = segment === "blocked";
    // Checkout precisa ficar acessível mesmo com o app bloqueado — é o
    // único caminho para o usuário pagar e desbloquear o próprio app.
    const allowedWhileBlocked = inBlockedScreen || segment === "checkout" || inPrivacyPolicy;

    if (isBlocked && !allowedWhileBlocked) {
      router.replace("/blocked");
    } else if (!isBlocked && inBlockedScreen) {
      router.replace("/(tabs)");
    }
  }, [authLoading, trialLoading, isAuthenticated, needsConsent, isBlocked, segments, router]);

  if (authLoading || trialLoading) {
    return (
      <View style={styles.loadingContainer}>
        <BrandLogo size={48} />
        <ActivityIndicator size="large" color={ticketColors.accent} style={styles.loadingSpinner} />
      </View>
    );
  }

  return (
    <View style={webBackdrop}>
      <StatusBar style={lightStatusBar ? "light" : "dark"} backgroundColor={lightStatusBar ? "#141B34" : ticketColors.pageBackground} />
      <View style={getWebFrame(useWideFrame)}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: ticketColors.pageBackground } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="auth" />
          <Stack.Screen name="blocked" />
          <Stack.Screen name="checkout" />
          <Stack.Screen name="privacy-policy" />
          <Stack.Screen name="forgot-password" />
          <Stack.Screen name="accept-policy" />
          <Stack.Screen name="request-deletion" />
          <Stack.Screen name="response" />
        </Stack>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 28,
    backgroundColor: ticketColors.pageBackground,
  },
  loadingSpinner: {
    opacity: 0.9,
  },
});

// Estilos com propriedades exclusivas da web (minHeight: "100dvh", boxShadow)
// que o StyleSheet.create do react-native rejeitaria em tempo de tipos.
const webBackdrop: ViewStyle =
  Platform.OS === "web"
    ? ({ flex: 1, alignItems: "center", backgroundColor: ticketColors.navy, minHeight: "100dvh" } as unknown as ViewStyle)
    : { flex: 1 };

// O painel do pátio (área "(tabs)") ganha um layout de dashboard com sidebar
// na web larga, então não deve ficar preso à largura de celular — as demais
// telas (auth/checkout/bloqueio/etc.) mantêm o "quadro" para preservar a
// proporção de ticket de estacionamento com que foram desenhadas.
function getWebFrame(wide: boolean): ViewStyle {
  if (Platform.OS !== "web") return { flex: 1 };
  if (wide) return { flex: 1, width: "100%" };

  return {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    backgroundColor: ticketColors.pageBackground,
    boxShadow: "0 20px 60px rgba(10, 15, 35, 0.35)",
  } as unknown as ViewStyle;
}
