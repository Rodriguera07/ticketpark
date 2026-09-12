import { useEffect } from "react";
import { useRouter } from "expo-router";

/**
 * Path aberto pela maquininha Cielo Smart depois de um `lio://print` (ou
 * `lio://payment`) — ver CieloSmartTerminalService.ts. O terminal manda o
 * app de volta pra essa rota (às vezes em "order://response", às vezes no
 * scheme principal do app; expo-router casa pelo path, então tanto faz)
 * carregando o resultado no query param `response`. O app já trata a
 * impressão como concluída assim que `Linking.openURL` retorna, então não há
 * nada pra fazer aqui além de sair dessa tela sem mostrar o 404 padrão do
 * expo-router ("Unmatched Route").
 */
export default function CieloSmartResponseScreen() {
  const router = useRouter();

  useEffect(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  }, [router]);

  return null;
}
