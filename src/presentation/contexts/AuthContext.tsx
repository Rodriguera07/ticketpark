import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus } from "react-native";
import { User } from "@/domain/entities/User";
import { RegisterUserUseCase } from "@/domain/usecases/RegisterUserUseCase";
import { LoginUserUseCase } from "@/domain/usecases/LoginUserUseCase";
import { LoginWithGoogleUseCase } from "@/domain/usecases/LoginWithGoogleUseCase";
import { LogoutUserUseCase } from "@/domain/usecases/LogoutUserUseCase";
import { GetCurrentUserUseCase } from "@/domain/usecases/GetCurrentUserUseCase";
import { ResetPasswordUseCase } from "@/domain/usecases/ResetPasswordUseCase";
import { CheckConsentUseCase } from "@/domain/usecases/CheckConsentUseCase";
import { AcceptPrivacyPolicyUseCase } from "@/domain/usecases/AcceptPrivacyPolicyUseCase";
import { DeleteAccountUseCase } from "@/domain/usecases/DeleteAccountUseCase";
import { AuthApiDataSource } from "@/data/datasources/AuthApiDataSource";
import { AuthRepositoryImpl } from "@/data/repositories/AuthRepositoryImpl";
import { PasswordResetApiClient } from "@/data/services/PasswordResetApiClient";

// Composition root simples (sem container de DI, escopo do app não justifica).
const authRepository = new AuthRepositoryImpl(new AuthApiDataSource());
const registerUserUseCase = new RegisterUserUseCase(authRepository);
const loginUserUseCase = new LoginUserUseCase(authRepository);
const loginWithGoogleUseCase = new LoginWithGoogleUseCase(authRepository);
const logoutUserUseCase = new LogoutUserUseCase(authRepository);
const getCurrentUserUseCase = new GetCurrentUserUseCase(authRepository);
const resetPasswordUseCase = new ResetPasswordUseCase(authRepository);
const checkConsentUseCase = new CheckConsentUseCase(authRepository);
const acceptPrivacyPolicyUseCase = new AcceptPrivacyPolicyUseCase(authRepository);
const deleteAccountUseCase = new DeleteAccountUseCase(authRepository);
const passwordResetApiClient = new PasswordResetApiClient();

interface AuthContextValue {
  loading: boolean;
  // true só durante a transição de logout (entre o clique em "Sair da
  // conta" e o app_layout.tsx terminar de navegar pra /auth) — usada só pra
  // escolher a legenda certa na tela de loading cheia (ver AppLoadingScreen
  // em app/_layout.tsx), não pra gatear nada sozinha.
  loggingOut: boolean;
  user: User | null;
  isAuthenticated: boolean;
  register: (email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  // Fluxo "Esqueci minha senha": 1) requestPasswordResetCode manda um código
  // de 6 dígitos por e-mail (via backend); 2) confirmPasswordReset confere o
  // código com o backend e, se bater, troca a senha no backend também (ver
  // AuthApiDataSource.resetPassword).
  requestPasswordResetCode: (email: string) => Promise<void>;
  confirmPasswordReset: (email: string, code: string, newPassword: string) => Promise<void>;
  // true quando a conta logada ainda não aceitou a versão atual da política
  // de privacidade (contas antigas, ou contas Google criadas sem passar pelo
  // checkbox de cadastro) — o _layout.tsx usa isso para forçar /accept-policy.
  needsConsent: boolean;
  acceptPrivacyPolicy: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [needsConsent, setNeedsConsent] = useState(false);
  const appState = useRef(AppState.currentState);
  // Evita rechecar o consentimento a cada volta de segundo plano para a
  // mesma conta já logada — só reavalia quando o usuário muda (novo login)
  // ou quando a checagem anterior falhou por erro de rede.
  const consentCheckedForUserId = useRef<string | null>(null);

  const ensureConsentChecked = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      consentCheckedForUserId.current = null;
      setNeedsConsent(false);
      return;
    }
    if (consentCheckedForUserId.current === currentUser.id) return;
    consentCheckedForUserId.current = currentUser.id;
    try {
      const accepted = await checkConsentUseCase.execute();
      setNeedsConsent(!accepted);
    } catch {
      consentCheckedForUserId.current = null;
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const currentUser = await getCurrentUserUseCase.execute();
      setUser(currentUser);
      setLoading(false);
      await ensureConsentChecked(currentUser);
    })();
  }, [ensureConsentChecked]);

  // Reavalia a sessão quando o app volta do segundo plano, para que o limite
  // de inatividade também derrube o login sem precisar fechar o app de vez.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const cameToForeground = appState.current.match(/inactive|background/) && nextState === "active";
      appState.current = nextState;
      if (cameToForeground) {
        getCurrentUserUseCase.execute().then((nextUser) => {
          setUser(nextUser);
          ensureConsentChecked(nextUser);
        });
      }
    });
    return () => subscription.remove();
  }, [ensureConsentChecked]);

  const register = useCallback(
    async (email: string, password: string) => {
      const registered = await registerUserUseCase.execute(email, password);
      setUser(registered);
      await ensureConsentChecked(registered);
    },
    [ensureConsentChecked]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const loggedIn = await loginUserUseCase.execute(email, password);
      setUser(loggedIn);
      await ensureConsentChecked(loggedIn);
    },
    [ensureConsentChecked]
  );

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      const loggedIn = await loginWithGoogleUseCase.execute(idToken);
      setUser(loggedIn);
      await ensureConsentChecked(loggedIn);
    },
    [ensureConsentChecked]
  );

  const logout = useCallback(async () => {
    // `setLoading(true)` prende o app na tela de loading cheia (ver
    // AppLoadingScreen/_layout.tsx) enquanto desloga — sem isso o corte de
    // painel pra tela de login acontecia no mesmo frame (o trabalho de
    // verdade, limpar AsyncStorage/SecureStore, é só local e rápido demais
    // pra sequer pintar algo). O piso mínimo de tempo que garante essa tela
    // ficar visível por tempo suficiente pra não parecer um flash fica
    // centralizado no _layout.tsx (useMinVisibleDuration), não aqui.
    setLoggingOut(true);
    setLoading(true);
    await logoutUserUseCase.execute();
    setUser(null);
    setNeedsConsent(false);
    consentCheckedForUserId.current = null;
    setLoading(false);
    setLoggingOut(false);
  }, []);

  const acceptPrivacyPolicy = useCallback(async () => {
    await acceptPrivacyPolicyUseCase.execute();
    setNeedsConsent(false);
  }, []);

  const deleteAccount = useCallback(async () => {
    await deleteAccountUseCase.execute();
    setUser(null);
    setNeedsConsent(false);
    consentCheckedForUserId.current = null;
  }, []);

  const requestPasswordResetCode = useCallback(async (email: string) => {
    const canReset = await resetPasswordUseCase.canReset(email);
    if (!canReset) {
      throw new Error(
        "Não encontramos uma conta com senha para este e-mail. Se você entra com o Google, use \"Continuar com o Google\"."
      );
    }
    await passwordResetApiClient.requestCode(email);
  }, []);

  const confirmPasswordReset = useCallback(async (email: string, code: string, newPassword: string) => {
    const { verified, resetTicket } = await passwordResetApiClient.verifyCode(email, code);
    if (!verified || !resetTicket) {
      throw new Error("Código inválido ou expirado.");
    }
    await resetPasswordUseCase.execute(email, newPassword, resetTicket);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      loggingOut,
      user,
      isAuthenticated: user !== null,
      register,
      login,
      loginWithGoogle,
      logout,
      requestPasswordResetCode,
      confirmPasswordReset,
      needsConsent,
      acceptPrivacyPolicy,
      deleteAccount,
    }),
    [
      loading,
      loggingOut,
      user,
      register,
      login,
      loginWithGoogle,
      logout,
      requestPasswordResetCode,
      confirmPasswordReset,
      needsConsent,
      acceptPrivacyPolicy,
      deleteAccount,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth deve ser usado dentro de um AuthProvider");
  }
  return context;
}
