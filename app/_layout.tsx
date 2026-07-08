import { useEffect } from "react";
import { ActivityIndicator, Platform, StyleSheet, View, ViewStyle } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colors } from "@/presentation/theme/colors";
import { TrialProvider, useTrial } from "@/presentation/contexts/TrialContext";
import { AuthProvider, useAuth } from "@/presentation/contexts/AuthContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <TrialProvider>
        <StatusBar style="light" backgroundColor={colors.background} />
        <RootNavigation />
      </TrialProvider>
    </AuthProvider>
  );
}

function RootNavigation() {
  const { loading: authLoading, isAuthenticated } = useAuth();
  const { loading: trialLoading, isBlocked } = useTrial();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (authLoading || trialLoading) return;

    const segment = segments[0];

    // Política de privacidade e recuperação de senha precisam ficar
    // acessíveis antes do login (a última também é chamada a partir do
    // próprio AuthScreen), sem entrar no fluxo normal de redirecionamento.
    const inPrivacyPolicy = segment === "privacy-policy";
    const inForgotPassword = segment === "forgot-password";

    if (!isAuthenticated) {
      if (segment !== "auth" && !inPrivacyPolicy && !inForgotPassword) {
        router.replace("/auth");
      }
      return;
    }

    if (segment === "auth") {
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
  }, [authLoading, trialLoading, isAuthenticated, isBlocked, segments, router]);

  if (authLoading || trialLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={webBackdrop}>
      <View style={getWebFrame()}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="auth" />
          <Stack.Screen name="blocked" />
          <Stack.Screen name="checkout" />
          <Stack.Screen name="privacy-policy" />
          <Stack.Screen name="forgot-password" />
        </Stack>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});

// Estilos com propriedades exclusivas da web (minHeight: "100dvh", boxShadow)
// que o StyleSheet.create do react-native rejeitaria em tempo de tipos.
const webBackdrop: ViewStyle =
  Platform.OS === "web"
    ? ({ flex: 1, alignItems: "center", backgroundColor: "#0A0A0A", minHeight: "100dvh" } as unknown as ViewStyle)
    : { flex: 1 };

// O app inteiro (painel do pátio incluso) roda dentro de um "quadro" de
// celular na web — mesmo em telas largas, a experiência web fica idêntica
// ao app nativo em vez de virar um dashboard de desktop separado.
function getWebFrame(): ViewStyle {
  if (Platform.OS !== "web") return { flex: 1 };

  return {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    backgroundColor: colors.background,
    boxShadow: "0 0 40px rgba(0, 0, 0, 0.6)",
  } as unknown as ViewStyle;
}
