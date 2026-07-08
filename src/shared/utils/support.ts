import { Linking } from "react-native";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_NUMBER } from "@/shared/constants/app";
import { showAlert } from "@/shared/utils/alert";

const DEFAULT_MESSAGE = "Olá! Preciso de ajuda com o TicketPark.";

export async function openSupportWhatsApp(message: string = DEFAULT_MESSAGE): Promise<void> {
  const url = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(url);
  } catch {
    showAlert("Não foi possível abrir o WhatsApp", "Tente novamente ou entre em contato pelo número (13) 98828-6748.");
  }
}

export async function openSupportEmail(subject = "Suporte TicketPark"): Promise<void> {
  const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
  try {
    await Linking.openURL(url);
  } catch {
    showAlert("Não foi possível abrir seu app de e-mail", `Envie uma mensagem para ${SUPPORT_EMAIL}.`);
  }
}
