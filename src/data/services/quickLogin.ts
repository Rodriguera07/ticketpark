import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

const CREDS_KEY = "ticketpark_quick_login";
const LAST_EMAIL_KEY = "@ticketpark:last_email";
const isNative = Platform.OS !== "web";

export interface QuickCredentials {
  email: string;
  password: string;
}

export type BiometricKind = "face" | "fingerprint" | "generic";

/** Último e-mail usado (não sensível) — pré-preenche o campo de login. */
export async function getLastEmail(): Promise<string> {
  return (await AsyncStorage.getItem(LAST_EMAIL_KEY)) ?? "";
}

export async function setLastEmail(email: string): Promise<void> {
  await AsyncStorage.setItem(LAST_EMAIL_KEY, email);
}

export async function clearLastEmail(): Promise<void> {
  await AsyncStorage.removeItem(LAST_EMAIL_KEY);
}

/** Biometria/PIN do aparelho configurados e disponíveis. */
export async function isBiometricAvailable(): Promise<boolean> {
  if (!isNative) return false;
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    return hasHardware && enrolled;
  } catch {
    return false;
  }
}

/**
 * Login rápido existe em todo app nativo. Com biometria configurada ela
 * protege a senha salva; em aparelhos sem biometria (ex.: maquininha Cielo
 * Smart) a senha continua criptografada no Keystore e o login é um toque.
 */
export async function isQuickLoginSupported(): Promise<boolean> {
  return isNative;
}

export async function getBiometricKind(): Promise<BiometricKind> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return "face";
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return "fingerprint";
  } catch {
    // cai no genérico
  }
  return "generic";
}

export async function hasQuickLoginCredentials(): Promise<boolean> {
  if (!isNative) return false;
  try {
    return (await SecureStore.getItemAsync(CREDS_KEY)) !== null;
  } catch {
    return false;
  }
}

/** E-mail da conta com login rápido ativo (só o e-mail — a senha só sai após a biometria). */
export async function getQuickLoginEmail(): Promise<string | null> {
  const stored = await readRaw();
  return stored?.email ?? null;
}

async function readRaw(): Promise<QuickCredentials | null> {
  if (!isNative) return null;
  try {
    const raw = await SecureStore.getItemAsync(CREDS_KEY);
    return raw ? (JSON.parse(raw) as QuickCredentials) : null;
  } catch {
    return null;
  }
}

export async function saveQuickLoginCredentials(creds: QuickCredentials): Promise<void> {
  if (!isNative) return;
  await SecureStore.setItemAsync(CREDS_KEY, JSON.stringify(creds));
}

export async function clearQuickLoginCredentials(): Promise<void> {
  if (!isNative) return;
  try {
    await SecureStore.deleteItemAsync(CREDS_KEY);
  } catch {
    // nada a limpar
  }
}

/**
 * Pede biometria (ou PIN/padrão do aparelho como alternativa) e, se o usuário
 * confirmar, devolve as credenciais salvas. null = cancelou/falhou.
 */
export async function unlockQuickLoginCredentials(): Promise<QuickCredentials | null> {
  const creds = await readRaw();
  if (!creds) return null;
  if (!(await isBiometricAvailable())) return creds;

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Entrar no Go Ticket Park",
    cancelLabel: "Usar senha",
    disableDeviceFallback: false,
  });
  return result.success ? creds : null;
}

/** Confirma a identidade antes de ativar o login rápido (evita ativar por engano). */
export async function confirmBiometric(promptMessage: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: "Cancelar" });
  return result.success;
}
