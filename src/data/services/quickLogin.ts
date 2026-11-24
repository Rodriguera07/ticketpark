import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

const CREDS_KEY = "ticketpark_quick_login";
const LAST_EMAIL_KEY = "@ticketpark:last_email";
const isNative = Platform.OS !== "web";
const WEB_QUICK_EMAIL_KEY = "@ticketpark:web_quick_email";

// Na web não existe cofre do aparelho: a senha fica no gerenciador de senhas
// do próprio navegador (Credential Management API — Chrome/Edge/Android), que
// a criptografa e só devolve após o usuário confirmar. Navegadores sem
// suporte (Safari/Firefox) ficam só com o e-mail lembrado.
type WebCredentialsApi = {
  store: (credential: unknown) => Promise<unknown>;
  get: (options: unknown) => Promise<{ id: string; password?: string } | null>;
  preventSilentAccess?: () => Promise<void>;
};

function webCredentials(): WebCredentialsApi | null {
  if (isNative || typeof window === "undefined") return null;
  const w = window as unknown as { PasswordCredential?: new (data: unknown) => unknown };
  const credentials = (navigator as unknown as { credentials?: WebCredentialsApi }).credentials;
  return w.PasswordCredential && credentials ? credentials : null;
}

function newWebPasswordCredential(email: string, password: string): unknown {
  const Ctor = (window as unknown as { PasswordCredential: new (data: unknown) => unknown }).PasswordCredential;
  return new Ctor({ id: email, password, name: email });
}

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
  return isNative || webCredentials() !== null;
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
  if (!isNative) return (await getQuickLoginEmail()) !== null;
  try {
    return (await SecureStore.getItemAsync(CREDS_KEY)) !== null;
  } catch {
    return false;
  }
}

/** E-mail da conta com login rápido ativo (só o e-mail — a senha só sai após a biometria). */
export async function getQuickLoginEmail(): Promise<string | null> {
  if (!isNative) {
    if (!webCredentials()) return null;
    return (await AsyncStorage.getItem(WEB_QUICK_EMAIL_KEY)) || null;
  }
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
  if (!isNative) {
    const api = webCredentials();
    if (!api) return;
    await api.store(newWebPasswordCredential(creds.email, creds.password));
    await AsyncStorage.setItem(WEB_QUICK_EMAIL_KEY, creds.email);
    return;
  }
  await SecureStore.setItemAsync(CREDS_KEY, JSON.stringify(creds));
}

/** Chamado ao sair da conta: na web, impede o navegador de reentrar sem o usuário tocar. */
export async function onLoggedOut(): Promise<void> {
  await webCredentials()?.preventSilentAccess?.().catch(() => undefined);
}

export async function clearQuickLoginCredentials(): Promise<void> {
  if (!isNative) {
    await AsyncStorage.removeItem(WEB_QUICK_EMAIL_KEY).catch(() => undefined);
    await webCredentials()?.preventSilentAccess?.().catch(() => undefined);
    return;
  }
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
  if (!isNative) {
    const api = webCredentials();
    if (!api) return null;
    // O navegador mostra o seletor de conta salva e devolve e-mail + senha.
    const credential = await api.get({ password: true, mediation: "optional" });
    return credential?.password ? { email: credential.id, password: credential.password } : null;
  }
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
