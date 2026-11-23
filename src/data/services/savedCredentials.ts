import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

const CREDENTIALS_KEY = "ticketpark_saved_credentials";
const isNative = Platform.OS !== "web";

export interface SavedCredentials {
  email: string;
  password: string;
}

/**
 * Credenciais do "Lembrar-me". Em aparelhos nativos ficam no Keychain/Keystore
 * (SecureStore); na web caem no AsyncStorage, igual ao token de sessão.
 * Sobrevivem ao logout de propósito — é isso que permite entrar com um toque
 * depois de sair ou de a sessão expirar. Só são apagadas ao desmarcar
 * "Lembrar-me" ou ao excluir a conta.
 */
export async function getSavedCredentials(): Promise<SavedCredentials | null> {
  try {
    const raw = isNative ? await SecureStore.getItemAsync(CREDENTIALS_KEY) : await AsyncStorage.getItem(CREDENTIALS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCredentials>;
    if (typeof parsed.email !== "string" || typeof parsed.password !== "string") return null;
    return { email: parsed.email, password: parsed.password };
  } catch {
    return null;
  }
}

export async function saveCredentials(credentials: SavedCredentials): Promise<void> {
  const raw = JSON.stringify(credentials);
  try {
    if (isNative) await SecureStore.setItemAsync(CREDENTIALS_KEY, raw);
    else await AsyncStorage.setItem(CREDENTIALS_KEY, raw);
  } catch {
    // Falha ao salvar não deve impedir o login.
  }
}

export async function clearSavedCredentials(): Promise<void> {
  try {
    if (isNative) await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
    else await AsyncStorage.removeItem(CREDENTIALS_KEY);
  } catch {
    // ignora
  }
}
