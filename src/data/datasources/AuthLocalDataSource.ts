import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { User } from "@/domain/entities/User";
import {
  HASH_ITERATIONS,
  LOGIN_LOCKOUT_MS,
  LOGIN_MAX_ATTEMPTS,
  PASSWORD_MIN_LENGTH,
  SESSION_INACTIVITY_TIMEOUT_MS,
} from "@/shared/constants/auth";

const KEYS = {
  accounts: "@ticketpark:auth_accounts",
  session: "@ticketpark:auth_session",
} as const;

interface StoredAccount {
  id: string;
  email: string;
  salt: string;
  passwordHash: string;
  failedAttempts: number;
  lockedUntil: string | null;
  // Contas "google" não têm senha própria — a identidade vem do token do
  // Google a cada login, então login por senha nunca deve valer para elas.
  provider: "password" | "google";
}

interface StoredSession {
  userId: string;
  lastActiveAt: string;
}

async function generateSalt(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// SHA-256 encadeado várias vezes com salt por conta: mais caro de forçar por
// força bruta do que um hash único, sem depender de módulo nativo (bcrypt/
// scrypt exigem prebuild fora do Expo Go). Não substitui um backend real,
// mas eleva o custo de ataque contra o storage local.
async function hashPassword(password: string, salt: string): Promise<string> {
  let hash = `${salt}:${password}`;
  for (let round = 0; round < HASH_ITERATIONS; round += 1) {
    hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, hash);
  }
  return hash;
}

export class AuthLocalDataSource {
  private async getAccounts(): Promise<StoredAccount[]> {
    const stored = await AsyncStorage.getItem(KEYS.accounts);
    return stored ? (JSON.parse(stored) as StoredAccount[]) : [];
  }

  private async saveAccounts(accounts: StoredAccount[]): Promise<void> {
    await AsyncStorage.setItem(KEYS.accounts, JSON.stringify(accounts));
  }

  async register(email: string, password: string): Promise<User> {
    const normalizedEmail = email.trim().toLowerCase();
    if (password.length < PASSWORD_MIN_LENGTH) {
      throw new Error(`A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);
    }

    const accounts = await this.getAccounts();
    if (accounts.some((account) => account.email === normalizedEmail)) {
      throw new Error("Já existe uma conta cadastrada com este e-mail.");
    }

    const salt = await generateSalt();
    const account: StoredAccount = {
      id: Crypto.randomUUID(),
      email: normalizedEmail,
      salt,
      passwordHash: await hashPassword(password, salt),
      failedAttempts: 0,
      lockedUntil: null,
      provider: "password",
    };
    await this.saveAccounts([...accounts, account]);
    await this.saveSession(account.id);
    return { id: account.id, email: account.email };
  }

  async login(email: string, password: string): Promise<User> {
    const normalizedEmail = email.trim().toLowerCase();
    const accounts = await this.getAccounts();
    const account = accounts.find((item) => item.email === normalizedEmail);

    // Mesma mensagem para conta inexistente e senha errada, para não revelar
    // por enumeração se um e-mail está cadastrado.
    const invalidCredentials = () => new Error("E-mail ou senha incorretos.");
    if (!account) {
      throw invalidCredentials();
    }

    if (account.provider === "google") {
      throw new Error("Esta conta usa login com Google. Toque em \"Continuar com o Google\".");
    }

    if (account.lockedUntil && new Date(account.lockedUntil).getTime() > Date.now()) {
      const minutesLeft = Math.ceil((new Date(account.lockedUntil).getTime() - Date.now()) / 60_000);
      throw new Error(`Muitas tentativas incorretas. Tente novamente em ${minutesLeft} minuto(s).`);
    }

    const passwordHash = await hashPassword(password, account.salt);
    if (passwordHash !== account.passwordHash) {
      account.failedAttempts += 1;
      if (account.failedAttempts >= LOGIN_MAX_ATTEMPTS) {
        account.lockedUntil = new Date(Date.now() + LOGIN_LOCKOUT_MS).toISOString();
        account.failedAttempts = 0;
      }
      await this.saveAccounts(accounts);
      throw invalidCredentials();
    }

    account.failedAttempts = 0;
    account.lockedUntil = null;
    await this.saveAccounts(accounts);
    await this.saveSession(account.id);
    return { id: account.id, email: account.email };
  }

  // Sem servidor próprio, a identidade da conta é o que o token do Google
  // atesta (e-mail já verificado pelo Google) — não há senha para conferir
  // aqui, só localizar ou criar a conta local correspondente.
  async loginWithGoogle(email: string): Promise<User> {
    const normalizedEmail = email.trim().toLowerCase();
    const accounts = await this.getAccounts();
    let account = accounts.find((item) => item.email === normalizedEmail);

    if (account && account.provider !== "google") {
      throw new Error("Já existe uma conta com este e-mail cadastrada por senha. Entre com e-mail e senha.");
    }

    if (!account) {
      account = {
        id: Crypto.randomUUID(),
        email: normalizedEmail,
        salt: "",
        passwordHash: "",
        failedAttempts: 0,
        lockedUntil: null,
        provider: "google",
      };
      await this.saveAccounts([...accounts, account]);
    }

    await this.saveSession(account.id);
    return { id: account.id, email: account.email };
  }

  // Só contas com senha própria podem passar por recuperação de senha —
  // contas "google" não têm hash local pra redefinir (a identidade é o
  // provedor). Não diferencia "não existe" de "é conta Google" na resposta
  // pra não revelar por enumeração se o e-mail está cadastrado.
  async canResetPassword(email: string): Promise<boolean> {
    const normalizedEmail = email.trim().toLowerCase();
    const accounts = await this.getAccounts();
    const account = accounts.find((item) => item.email === normalizedEmail);
    return account?.provider === "password";
  }

  async resetPassword(email: string, newPassword: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      throw new Error(`A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);
    }

    const accounts = await this.getAccounts();
    const account = accounts.find((item) => item.email === normalizedEmail && item.provider === "password");
    if (!account) {
      throw new Error("Conta não encontrada.");
    }

    account.salt = await generateSalt();
    account.passwordHash = await hashPassword(newPassword, account.salt);
    account.failedAttempts = 0;
    account.lockedUntil = null;
    await this.saveAccounts(accounts);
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

    const accounts = await this.getAccounts();
    const account = accounts.find((item) => item.id === session.userId);
    if (!account) {
      await AsyncStorage.removeItem(KEYS.session);
      return null;
    }

    await this.saveSession(account.id);
    return { id: account.id, email: account.email };
  }

  private async saveSession(userId: string): Promise<void> {
    const session: StoredSession = { userId, lastActiveAt: new Date().toISOString() };
    await AsyncStorage.setItem(KEYS.session, JSON.stringify(session));
  }
}
