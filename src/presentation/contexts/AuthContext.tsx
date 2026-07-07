import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus } from "react-native";
import { User } from "@/domain/entities/User";
import { RegisterUserUseCase } from "@/domain/usecases/RegisterUserUseCase";
import { LoginUserUseCase } from "@/domain/usecases/LoginUserUseCase";
import { LoginWithGoogleUseCase } from "@/domain/usecases/LoginWithGoogleUseCase";
import { LogoutUserUseCase } from "@/domain/usecases/LogoutUserUseCase";
import { GetCurrentUserUseCase } from "@/domain/usecases/GetCurrentUserUseCase";
import { AuthLocalDataSource } from "@/data/datasources/AuthLocalDataSource";
import { AuthRepositoryImpl } from "@/data/repositories/AuthRepositoryImpl";

// Composition root simples (sem container de DI, escopo do app não justifica).
const authRepository = new AuthRepositoryImpl(new AuthLocalDataSource());
const registerUserUseCase = new RegisterUserUseCase(authRepository);
const loginUserUseCase = new LoginUserUseCase(authRepository);
const loginWithGoogleUseCase = new LoginWithGoogleUseCase(authRepository);
const logoutUserUseCase = new LogoutUserUseCase(authRepository);
const getCurrentUserUseCase = new GetCurrentUserUseCase(authRepository);

interface AuthContextValue {
  loading: boolean;
  user: User | null;
  isAuthenticated: boolean;
  register: (email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (email: string) => Promise<void>;
  logout: () => Promise<void>;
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

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      user,
      isAuthenticated: user !== null,
      register,
      login,
      loginWithGoogle,
      logout,
    }),
    [loading, user, register, login, loginWithGoogle, logout]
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
