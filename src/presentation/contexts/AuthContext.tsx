import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus } from "react-native";
import { User } from "@/domain/entities/User";
import { RegisterUserUseCase } from "@/domain/usecases/RegisterUserUseCase";
import { LoginUserUseCase } from "@/domain/usecases/LoginUserUseCase";
import { LoginWithGoogleUseCase } from "@/domain/usecases/LoginWithGoogleUseCase";
import { LogoutUserUseCase } from "@/domain/usecases/LogoutUserUseCase";
import { GetCurrentUserUseCase } from "@/domain/usecases/GetCurrentUserUseCase";
import { ResetPasswordUseCase } from "@/domain/usecases/ResetPasswordUseCase";
import { AuthLocalDataSource } from "@/data/datasources/AuthLocalDataSource";
import { AuthRepositoryImpl } from "@/data/repositories/AuthRepositoryImpl";
import { PasswordResetApiClient } from "@/data/services/PasswordResetApiClient";

// Composition root simples (sem container de DI, escopo do app não justifica).
const authRepository = new AuthRepositoryImpl(new AuthLocalDataSource());
const registerUserUseCase = new RegisterUserUseCase(authRepository);
const loginUserUseCase = new LoginUserUseCase(authRepository);
const loginWithGoogleUseCase = new LoginWithGoogleUseCase(authRepository);
const logoutUserUseCase = new LogoutUserUseCase(authRepository);
const getCurrentUserUseCase = new GetCurrentUserUseCase(authRepository);
const resetPasswordUseCase = new ResetPasswordUseCase(authRepository);
const passwordResetApiClient = new PasswordResetApiClient();

interface AuthContextValue {
  loading: boolean;
  user: User | null;
  isAuthenticated: boolean;
  register: (email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  // Fluxo "Esqueci minha senha": 1) requestPasswordResetCode manda um código
  // de 6 dígitos por e-mail (via backend); 2) confirmPasswordReset confere o
  // código com o backend e, se bater, troca a senha localmente (a conta em
  // si nunca sai do dispositivo — ver AuthLocalDataSource).
  requestPasswordResetCode: (email: string) => Promise<void>;
  confirmPasswordReset: (email: string, code: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setUser(await getCurrentUserUseCase.execute());
      setLoading(false);
    })();
  }, []);

  // Reavalia a sessão quando o app volta do segundo plano, para que o limite
  // de inatividade também derrube o login sem precisar fechar o app de vez.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const cameToForeground = appState.current.match(/inactive|background/) && nextState === "active";
      appState.current = nextState;
      if (cameToForeground) {
        getCurrentUserUseCase.execute().then(setUser);
      }
    });
    return () => subscription.remove();
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    setUser(await registerUserUseCase.execute(email, password));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setUser(await loginUserUseCase.execute(email, password));
  }, []);

  const loginWithGoogle = useCallback(async (email: string) => {
    setUser(await loginWithGoogleUseCase.execute(email));
  }, []);

  const logout = useCallback(async () => {
    await logoutUserUseCase.execute();
    setUser(null);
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
    const verified = await passwordResetApiClient.verifyCode(email, code);
    if (!verified) {
      throw new Error("Código inválido ou expirado.");
    }
    await resetPasswordUseCase.execute(email, newPassword);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      user,
      isAuthenticated: user !== null,
      register,
      login,
      loginWithGoogle,
      logout,
      requestPasswordResetCode,
      confirmPasswordReset,
    }),
    [loading, user, register, login, loginWithGoogle, logout, requestPasswordResetCode, confirmPasswordReset]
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
