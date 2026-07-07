import { useEffect, useRef } from "react";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/google";

// Sem isso, na web o navegador não fecha a aba/popup de OAuth sozinho depois
// que o Google redireciona de volta.
WebBrowser.maybeCompleteAuthSession();

// Sem backend próprio para validar assinatura de token, tratamos o e-mail
// que o próprio Google já verificou como suficiente para autenticar --
// mesmo nível de confiança que o resto do auth local (ver AuthLocalDataSource).
function decodeGoogleIdToken(idToken: string): { email: string } | null {
  try {
    const payload = idToken.split(".")[1];
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json =
      typeof atob === "function"
        ? decodeURIComponent(
            atob(padded)
              .split("")
              .map((char) => "%" + char.charCodeAt(0).toString(16).padStart(2, "0"))
              .join("")
          )
        : Buffer.from(padded, "base64").toString("utf8");
    const claims = JSON.parse(json) as { email?: unknown };
    return typeof claims.email === "string" ? { email: claims.email } : null;
  } catch {
    return null;
  }
}

interface UseGoogleSignInParams {
  onSuccess: (email: string) => void;
  onError: (message: string) => void;
}

export function useGoogleSignIn({ onSuccess, onError }: UseGoogleSignInParams) {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
  const configured = Boolean(webClientId || iosClientId || androidClientId);

  // Google.useAuthRequest lança na hora (dentro de um useMemo) se o client id
  // da plataforma atual vier undefined, o que derrubaria a tela de login
  // inteira antes mesmo de podermos checar `configured`. Um placeholder
  // inofensivo mantém o hook montável; o botão só chama promptAsync quando
  // `configured` é true, então esse valor nunca chega a ser usado de verdade.
  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: webClientId || "not-configured.apps.googleusercontent.com",
    iosClientId: iosClientId || "not-configured.apps.googleusercontent.com",
    androidClientId: androidClientId || "not-configured.apps.googleusercontent.com",
    responseType: "id_token",
    scopes: ["openid", "profile", "email"],
  });

  // Evita reprocessar a mesma response (o objeto se mantém igual entre
  // renders até a próxima tentativa de login).
  const handledResponseRef = useRef<typeof response>(null);

  useEffect(() => {
    if (!response || response === handledResponseRef.current) return;
    handledResponseRef.current = response;

    if (response.type === "success") {
      const idToken = response.params?.id_token ?? response.authentication?.idToken;
      const profile = idToken ? decodeGoogleIdToken(idToken) : null;
      if (profile) {
        onSuccess(profile.email);
      } else {
        onError("Não foi possível ler os dados da conta Google.");
      }
    } else if (response.type === "error") {
      onError("Não foi possível entrar com o Google. Tente novamente.");
    }
  }, [response, onSuccess, onError]);

  return {
    configured,
    ready: configured && Boolean(request),
    promptAsync,
  };
}
