import AsyncStorage from "@react-native-async-storage/async-storage";
import { User } from "@/domain/entities/User";
import { SESSION_INACTIVITY_TIMEOUT_MS } from "@/shared/constants/auth";
import { PRIVACY_POLICY_VERSION } from "@/shared/constants/app";
import { authHeaders } from "@/data/services/authToken";

const KEYS = {
  session: "@ticketpark:auth_session",
} as const;

interface StoredSession {
  userId: string;
  email: string;
  createdAt: string | null;
  lastActiveAt: string;
  token: string | null;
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

  async loginWithGoogle(email: string): Promise<User> {
    const account = await this.post<User & { token: string }>("/api/google-login", { email });
    await this.saveSession(account.id, account.email, account.createdAt, account.token);
    return account;
  }

  async canResetPassword(email: string): Promise<boolean> {
    const result = await this.post<{ canReset: boolean }>("/api/account-provider", { email });
    return result.canReset;
  }

  async resetPassword(email: string, newPassword: string): Promise<void> {
    await this.post<{ success: boolean }>("/api/password-reset", { action: "reset", email, newPassword });
  }

  async logout(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.session);
  }

  async getCurrentUser(): Promise<User | null> {
    const stored = await AsyncStorage.getItem(KEYS.session);
    if (!stored) {
      return null;
    }

    const session = JSON.parse(stored) as StoredSession;
    const elapsedMs = Date.now() - new Date(session.lastActiveAt).getTime();
    if (elapsedMs > SESSION_INACTIVITY_TIMEOUT_MS) {
      await AsyncStorage.removeItem(KEYS.session);
      return null;
    }

    // Sessão salva antes do token de autenticação existir (ver
    // server/lib/sessionToken) — sem token, toda chamada autenticada vai
    // falhar com 401 mesmo assim, então já desloga aqui de forma limpa em
    // vez de deixar o usuário ver um erro de API confuso mais tarde.
    if (!session.token) {
      await AsyncStorage.removeItem(KEYS.session);
      return null;
    }

    await this.saveSession(session.userId, session.email, session.createdAt ?? null, session.token);
    return { id: session.userId, email: session.email, createdAt: session.createdAt ?? null };
  }

  private async saveSession(userId: string, email: string, createdAt: string | null, token: string | null): Promise<void> {
    const session: StoredSession = { userId, email, createdAt, lastActiveAt: new Date().toISOString(), token };
    await AsyncStorage.setItem(KEYS.session, JSON.stringify(session));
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
  }
}
