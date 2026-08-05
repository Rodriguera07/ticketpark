import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "ticketpark_session_token";
const isNative = Platform.OS !== "web";

/**
 * O token de sessão (Bearer, válido por 60 dias) fica separado do resto da
 * sessão (guardada em AsyncStorage, ver AuthApiDataSource) e vai pro
 * Keychain (iOS) / Keystore-backed EncryptedSharedPreferences (Android) via
 * SecureStore — ao contrário do AsyncStorage, que é um arquivo/SQLite em
 * texto puro, legível via extração de backup ou ADB run-as num device
 * comprometido. SecureStore não tem implementação nativa na web, então cai
 * pro AsyncStorage lá (mesmo risco que qualquer app web guardando token em
 * localStorage — não há Keychain de navegador).
 */
export async function getSecureToken(): Promise<string | null> {
  if (isNative) return SecureStore.getItemAsync(TOKEN_KEY);
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setSecureToken(token: string): Promise<void> {
  if (isNative) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } else {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  }
}

export async function clearSecureToken(): Promise<void> {
  if (isNative) {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}
