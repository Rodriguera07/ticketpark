import { useEffect, useRef } from "react";
import { Platform, StyleSheet, useWindowDimensions, View, ViewStyle } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Stack, useRouter, useSegments } from "expo-router";
import Head from "expo-router/head";
import { StatusBar } from "expo-status-bar";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { useAppFonts } from "@/presentation/theme/fonts";
import { AppLoadingScreen } from "@/presentation/components/AppLoadingScreen";
import { PageBackground } from "@/presentation/components/PageBackground";
import { useMinVisibleDuration } from "@/presentation/hooks/useMinVisibleDuration";
import { APP_NAME } from "@/shared/constants/app";
import { TrialProvider, useTrial } from "@/presentation/contexts/TrialContext";
import { AuthProvider, useAuth } from "@/presentation/contexts/AuthContext";
import { NotificationsProvider } from "@/presentation/contexts/NotificationsContext";
import { ToastProvider } from "@/presentation/contexts/ToastContext";

// Piso mínimo (ms) que cada tela de loading cheia fica visível — sem isso,
// numa conexão rápida (localhost, boa rede) a checagem de sessão/trial e o
// redirect entre rotas resolviam tão rápido que a tela de loading passava
// batido, parecendo um corte seco entre telas em vez de uma transição.
const MIN_LOADING_SCREEN_MS = 500;

export default function RootLayout() {
  const [fontsLoaded] = useAppFonts();
  const showFontsLoading = useMinVisibleDuration(!fontsLoaded, MIN_LOADING_SCREEN_MS);

  if (showFontsLoading) {
    return <AppLoadingScreen />;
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
              <ToastProvider>
                <Head>
                  <title>{APP_NAME}</title>
                </Head>
                <StatusBar style="dark" backgroundColor={ticketColors.pageBackground} />
                <RootNavigation />
              </ToastProvider>
            </NotificationsProvider>
          </TrialProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// A partir daqui a tela de auth assume seu próprio layout de 2 colunas
// (painel de marca + card), então precisa escapar do "quadro" de celular de
// 480px — mesmo valor do tier "desktop" usado dentro do AuthScreen.
const AUTH_DESKTOP_BREAKPOINT = 1024;

interface AuthGateState {
  isAuthenticated: boolean;
  needsConsent: boolean;
  isBlocked: boolean;
}

/**
 * Decide se o segmento atual é permitido dado o estado de auth/trial, e se
 * não for, pra onde redirecionar — função pura reaproveitada tanto pelo
 * useEffect (que dispara o router.replace de verdade) quanto pelo render
 * (que usa o mesmo resultado só pra decidir se mostra o spinner). Antes só
 * o useEffect sabia disso: como o segmento inicial de "/" bate com
 * app/(tabs)/index.tsx, a 1ª renderização sempre pintava o Dashboard por um
 * frame — mesmo deslogado — antes do efeito (que só roda depois do commit)
 * disparar o replace pra /auth. Daí o "pisca e volta pro login" de ~1s.
 */
type RedirectTarget = "/auth" | "/(tabs)" | "/accept-policy" | "/blocked";

function resolveRedirectTarget(segment: string | undefined, state: AuthGateState): RedirectTarget | null {
  const { isAuthenticated, needsConsent, isBlocked } = state;

  // Política de privacidade, exclusão de dados e recuperação de senha
  // precisam ficar acessíveis antes do login (a última também é chamada a
  // partir do próprio AuthScreen), sem entrar no fluxo normal de
  // redirecionamento.
  const inPrivacyPolicy = segment === "privacy-policy";
  const inForgotPassword = segment === "forgot-password";
  const inRequestDeletion = segment === "request-deletion";

  if (!isAuthenticated) {
    if (segment !== "auth" && !inPrivacyPolicy && !inForgotPassword && !inRequestDeletion) {
      return "/auth";
    }
    return null;
  }

  if (segment === "auth") {
    return "/(tabs)";
  }

  const inAcceptPolicy = segment === "accept-policy";

  // Sem consentimento registrado (contas antigas, ou contas Google criadas
  // sem passar pelo checkbox de cadastro), o app fica preso na tela de
  // aceite — checado antes até do bloqueio de trial, pois sem aceite o
  // usuário não deve ver mais nada do app.
  if (needsConsent && !inAcceptPolicy && !inPrivacyPolicy) {
    return "/accept-policy";
  }
  if (!needsConsent && inAcceptPolicy) {
    return "/(tabs)";
  }

  const inBlockedScreen = segment === "blocked";
  // Checkout precisa ficar acessível mesmo com o app bloqueado — é o
  // único caminho para o usuário pagar e desbloquear o próprio app.
  const allowedWhileBlocked = inBlockedScreen || segment === "checkout" || inPrivacyPolicy;

  if (isBlocked && !allowedWhileBlocked) {
    return "/blocked";
  }
  if (!isBlocked && inBlockedScreen) {
    return "/(tabs)";
  }

  return null;
}

function RootNavigation() {
  const { loading: authLoading, loggingOut, isAuthenticated, needsConsent } = useAuth();
  const { loading: trialLoading, isBlocked } = useTrial();
  const segments = useSegments();
  const router = useRouter();
  const { width } = useWindowDimensions();

  // Na web, o app roda dentro de um "quadro" de celular (para as telas de
  // checkout/bloqueio/etc., desenhadas como um ticket de estacionamento). A
  // área (tabs) sempre escapa dele (dashboard com sidebar ou barra de abas,
  // decidido em app/(tabs)/_layout.tsx). A tela de auth escapa só a partir do
  // tier desktop, quando ela própria vira um layout de 2 colunas — abaixo
  // disso ela é só mais uma tela "em formato de ticket" dentro do quadro.
  const isTabsArea = segments[0] === "(tabs)";
  const isWideAuthArea = segments[0] === "auth" && width >= AUTH_DESKTOP_BREAKPOINT;
  const useWideFrame = Platform.OS === "web" && (isTabsArea || isWideAuthArea);

  const isCheckingSession = authLoading || trialLoading;
  const redirectTarget = isCheckingSession
    ? null
    : resolveRedirectTarget(segments[0], { isAuthenticated, needsConsent, isBlocked });

  useEffect(() => {
    if (redirectTarget) router.replace(redirectTarget);
  }, [redirectTarget, router]);

  // Qual legenda mostrar enquanto a tela de loading está de fato ativa — ou
  // null quando não há motivo nenhum pra ela existir agora (Stack livre pra
  // pintar o segmento atual).
  const activeLabel = isCheckingSession
    ? loggingOut
      ? "Saindo..."
      : "Verificando sua sessão..."
    : redirectTarget
      ? redirectTarget === "/(tabs)"
        ? "Entrando..."
        : "Carregando..."
      : null;

  // `activeLabel` já volta a null assim que authLoading/redirectTarget
  // resolvem de verdade (ex: logout é só uma limpeza local, resolve em
  // poucos ms) — bem antes do piso mínimo de visibilidade abaixo terminar de
  // contar. Sem congelar a legenda aqui, a tela ficava visível (pelo piso)
  // mas caía pro rótulo genérico errado ("Carregando...") assim que o motivo
  // de verdade (loggingOut, por ex.) já tinha voltado a false.
  const frozenLabelRef = useRef(activeLabel);
  if (activeLabel !== null) frozenLabelRef.current = activeLabel;

  // Um único piso mínimo de visibilidade cobrindo as duas fases (checando
  // sessão/trial, depois esperando o redirect navegar de fato) — assim a
  // troca de legenda entre elas acontece dentro da MESMA tela de loading já
  // visível, em vez de duas janelas de espera separadas somando o dobro do
  // tempo. Enquanto existir qualquer uma das duas, segura essa tela em vez
  // de deixar o Stack pintar a tela do segmento atual (ex: Dashboard em "/"
  // por ser a rota padrão) — ela só aparece de fato quando o segmento muda
  // pra uma rota permitida.
  const showLoadingScreen = useMinVisibleDuration(activeLabel !== null, MIN_LOADING_SCREEN_MS);

  // O <Stack> abaixo é sempre montado, mesmo com a tela de loading por cima
  // — antes (`if (showLoadingScreen) return <AppLoadingScreen ... />`) o
  // loading SUBSTITUÍA a árvore inteira, desmontando o Stack (e todas as
  // telas dentro dele) toda vez que entrava/saía do estado de loading. Isso
  // piscava (unmount abrupto + remount do zero) em vez de só cobrir a tela
  // com um overlay — e, pior, aparentava derrubar junto o AuthProvider/
  // TrialProvider (acima deste componente), fazendo toda checagem de sessão
  // reiniciar do zero no meio da transição. Manter o Stack sempre vivo e só
  // desenhar o loading por cima resolve as duas coisas de uma vez.
  const stack = (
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
  );

  return (
    <View style={webBackdrop}>
      <View style={getWebFrame(useWideFrame)}>
        {/* Mesmo motivo: antes isso trocava o TIPO do wrapper (View vs
            PageBackground/LinearGradient) conforme a área, o que também
            derruba e remonta tudo que está dentro — aqui o wrapper em volta
            do Stack é sempre o mesmo View; o gradiente decorativo (fora da
            área (tabs)) vira só um fundo absolutamente posicionado atrás,
            sem nunca trocar o tipo do elemento que envolve o Stack. */}
        {!isTabsArea && <PageBackground style={StyleSheet.absoluteFillObject} />}
        {stack}
      </View>
      {/* Overlay como irmão direto de `webBackdrop` (não aninhado dentro do
          View com maxWidth/centralização do "quadro" de auth/checkout) —
          precisa cobrir a janela inteira, não só aquele quadro de 480px. */}
      {showLoadingScreen && (
        <View style={StyleSheet.absoluteFillObject}>
          <AppLoadingScreen label={frozenLabelRef.current ?? undefined} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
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
    boxShadow: "0 20px 60px rgba(10, 15, 35, 0.35)",
  } as unknown as ViewStyle;
}
