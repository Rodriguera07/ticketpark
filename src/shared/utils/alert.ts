import { Alert, Platform } from "react-native";

interface AlertButton {
  text: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void;
}

/**
 * Alert.alert() do react-native-web é um no-op (não exibe nada e nunca
 * chama onPress), então qualquer confirmação construída com ele fica
 * "quebrada" no navegador. Esta função substitui Alert.alert com o mesmo
 * formato de assinatura, caindo para window.alert/confirm na web.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== "web") {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = [title, message].filter(Boolean).join("\n\n");

  if (!buttons || buttons.length <= 1) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }

  const cancelButton = buttons.find((button) => button.style === "cancel");
  const confirmButton = buttons.find((button) => button !== cancelButton) ?? buttons[buttons.length - 1];

  if (window.confirm(text)) {
    confirmButton.onPress?.();
  } else {
    cancelButton?.onPress?.();
  }
}
