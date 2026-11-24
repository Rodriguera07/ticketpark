import AsyncStorage from "@react-native-async-storage/async-storage";
import { User } from "@/domain/entities/User";
import { SESSION_INACTIVITY_TIMEOUT_MS } from "@/shared/constants/auth";
import { PRIVACY_POLICY_VERSION } from "@/shared/constants/app";
import { authHeaders } from "@/data/services/authToken";
import { clearSecureToken, getSecureToken, setSecureToken } from "@/data/services/secureToken";

const KEYS = {
  session: "@ticketpark:auth_session",
} as const;

// O token em si NÃO mora aqui — vai pro SecureStore (ver secureToken.ts),
// que criptografa no Keychain/Keystore. Esta struct guarda só metadados não
// sensíveis (pra decidir timeout de inatividade e exibir a conta logada)
// sem duplicar o token em texto puro no AsyncStorage.
interface StoredSession {
  userId: string;
  email: string;
  createdAt: string | null;
  lastActiveAt: string;
}

interface ApiErrorBody {
  error?: string;
}

/**
 * Contas centralizadas no backend (server/api/register|login|google-login|
 * account-provider|password-reset) — garante e-mail único de verdade entre
 * dispositivos, ao contrário do antigo AuthLocalDataSource, que guardava
 * contas isoladas por navegador/aparelho no AsyncStorage. Só a sessão
 * (qual conta está logada *neste* dispositivo) continua local.
 */
export class AuthApiDataSource {
  constructor(private readonly apiBaseUrl: string | undefined = process.env.EXPO_PUBLIC_PAYMENT_API_URL) {}

  private requireBaseUrl(): string {
    if (!this.apiBaseUrl) {
      throw new Error("Servidor não configurado (EXPO_PUBLIC_PAYMENT_API_URL ausente).");
    }
    return this.apiBaseUrl;
  }

  private async post<T>(path: string, body: unknown, extraHeaders: Record<string, string> = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.requireBaseUrl()}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...extraHeaders },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as (T & ApiErrorBody) | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível completar a operação agora.");
    }
    return data as T;
  }

  private async postAuthed<T>(path: string, body: unknown): Promise<T> {
    return this.post<T>(path, body, await authHeaders());
  }

  async register(email: string, password: string): Promise<User> {
    const account = await this.post<User & { token: string }>("/api/register", {
      email,
      password,
      acceptedPrivacyPolicyVersion: PRIVACY_POLICY_VERSION,
    });
    await this.saveSession(account.id, account.email, account.createdAt, account.token);
    return account;
  }

  async login(email: string, password: string): Promise<User> {
    const account = await this.post<User & { token: string }>("/api/login", { email, password });
    await this.saveSession(account.id, account.email, account.createdAt, account.token);
    return account;
  }

  async loginWithGoogle(idToken: string): Promise<User> {
    const account = await this.post<User & { token: string }>("/api/google-login", { idToken });
    await this.saveSession(account.id, account.email, account.createdAt, account.token);
    return account;
  }

  async canResetPassword(email: string): Promise<boolean> {
    const result = await this.post<{ canReset: boolean }>("/api/account-provider", { email });
    return result.canReset;
  }

  async resetPassword(email: string, newPassword: string, resetTicket: string): Promise<void> {
    await this.post<{ success: boolean }>("/api/password-reset", { action: "reset", email, newPassword, resetTicket });
  }

  async logout(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.session);
    await clearSecureToken();
  }

  async getCurrentUser(): Promise<User | null> {
    try {
      const stored = await AsyncStorage.getItem(KEYS.session);
      if (!stored) {
        return null;
      }

      const session = JSON.parse(stored) as StoredSession;
      const elapsedMs = Date.now() - new Date(session.lastActiveAt).getTime();
      if (Number.isNaN(elapsedMs) || elapsedMs > SESSION_INACTIVITY_TIMEOUT_MS) {
        await this.logout();
        return null;
      }

      // Sessão salva antes do token de autenticação existir (ver
      // server/lib/sessionToken) — sem token, toda chamada autenticada vai
      // falhar com 401 mesmo assim, então já desloga aqui de forma limpa em
      // vez de deixar o usuário ver um erro de API confuso mais tarde.
      const token = await getSecureToken();
      if (!token) {
        await this.logout();
        return null;
      }

      await this.saveSession(session.userId, session.email, session.createdAt ?? null, token);
      return { id: session.userId, email: session.email, createdAt: session.createdAt ?? null };
    } catch {
      // Sessão corrompida ou Keystore indisponível: cai na tela de login (que
      // oferece o login rápido) em vez de travar o app no splash.
      await this.logout().catch(() => undefined);
      return null;
    }
  }

  private async saveSession(userId: string, email: string, createdAt: string | null, token: string | null): Promise<void> {
    const session: StoredSession = { userId, email, createdAt, lastActiveAt: new Date().toISOString() };
    await AsyncStorage.setItem(KEYS.session, JSON.stringify(session));
    if (token) {
      await setSecureToken(token);
    }
  }

  // consent-status, consent e delete-account foram consolidados no endpoint
  // /api/account-provider (roteado por `action` no body) para caber no limite
  // de 12 Serverless Functions do plano Hobby da Vercel.
  async checkConsent(): Promise<boolean> {
    const result = await this.postAuthed<{ accepted: boolean }>("/api/account-provider", { action: "check-consent" });
    return result.accepted;
  }

  async acceptPrivacyPolicy(): Promise<void> {
    await this.postAuthed<{ success: boolean }>("/api/account-provider", {
      action: "accept-consent",
      version: PRIVACY_POLICY_VERSION,
    });
  }

  /**
   * Exclusão irreversível: apaga a conta e todos os dados no servidor, então
   * limpa TUDO que o dispositivo guarda (sessão, config do estacionamento,
   * caches) — não só a sessão, como faz logout().
   */
  async deleteAccount(): Promise<void> {
    await this.postAuthed<{ success: boolean }>("/api/account-provider", { action: "delete" });
    await AsyncStorage.clear();
    await clearSecureToken();
  }
}
