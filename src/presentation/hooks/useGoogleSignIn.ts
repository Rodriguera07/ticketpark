import { useEffect, useRef } from "react";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/google";

// Sem isso, na web o navegador não fecha a aba/popup de OAuth sozinho depois
// que o Google redireciona de volta.
WebBrowser.maybeCompleteAuthSession();

interface UseGoogleSignInParams {
  // Manda o id_token bruto pro backend verificar a assinatura/emissor/
  // audiência (ver server/lib/googleAuth.ts) — decodificar o e-mail aqui no
  // cliente e confiar nele sem checar a assinatura permitiria forjar
  // qualquer e-mail.
  onSuccess: (idToken: string) => void;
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
      if (idToken) {
        onSuccess(idToken);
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
