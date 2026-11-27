import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus } from "react-native";
import { TrialStatus } from "@/domain/entities/Subscription";
import { CheckTrialStatusUseCase } from "@/domain/usecases/CheckTrialStatusUseCase";
import { ActivateSubscriptionUseCase } from "@/domain/usecases/ActivateSubscriptionUseCase";
import { SubscriptionLocalDataSource } from "@/data/datasources/SubscriptionLocalDataSource";
import { SubscriptionRepositoryImpl } from "@/data/repositories/SubscriptionRepositoryImpl";
import { useAuth } from "@/presentation/contexts/AuthContext";

// Composition root simples (sem container de DI, escopo do app não justifica).
const subscriptionRepository = new SubscriptionRepositoryImpl(new SubscriptionLocalDataSource());
const checkTrialStatusUseCase = new CheckTrialStatusUseCase(subscriptionRepository);
const activateSubscriptionUseCase = new ActivateSubscriptionUseCase(subscriptionRepository);

interface TrialContextValue {
  loading: boolean;
  trialStatus: TrialStatus | null;
  isBlocked: boolean;
  daysRemaining: number;
  activating: boolean;
  activateSubscription: (chargeId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const TrialContext = createContext<TrialContextValue | undefined>(undefined);

export function TrialProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const accountId = user?.id ?? null;
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);

  const refresh = useCallback(async () => {
    const status = await checkTrialStatusUseCase.execute(accountId, user?.createdAt ?? null);
    setTrialStatus(status);
  }, [accountId, user?.createdAt]);

  useEffect(() => {
    // Sem conta (ainda não logou, ou acabou de deslogar) não há trial pra
    // checar — resolve na hora sem passar por `loading`, que senão reacende
    // a tela de loading cheia bem no meio de um logout (accountId cai pra
    // null, o efeito reroda, e o app fica "Verificando sua sessão..." de
    // novo por cima do que já era pra ser só uma transição de saída).
    if (!accountId) {
      setTrialStatus(null);
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      await refresh();
      setLoading(false);
    })();
  }, [accountId, refresh]);

  // Sem isso, um trial que vence ou uma assinatura que expira com o app
  // aberto/em segundo plano só era detectado num próximo cold start — o
  // usuário continuava vendo a tela normal enquanto leituras/gravações de
  // ingresso já estavam sendo bloqueadas (402) no servidor. Reavalia ao
  // voltar do background, igual ao AuthContext faz para a sessão.
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const cameToForeground = appState.current.match(/inactive|background/) && nextState === "active";
      appState.current = nextState;
      if (cameToForeground) {
        refresh();
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  const activateSubscription = useCallback(
    async (chargeId: string) => {
      if (!accountId) {
        throw new Error("É preciso estar logado para ativar a assinatura.");
      }

      setActivating(true);
      try {
        await activateSubscriptionUseCase.execute(accountId, chargeId);
        await refresh();
      } finally {
        setActivating(false);
      }
    },
    [accountId, refresh]
  );

  const value = useMemo<TrialContextValue>(
    () => ({
      loading,
      trialStatus,
      isBlocked: trialStatus?.isBlocked ?? false,
      daysRemaining: trialStatus?.daysRemaining ?? 0,
      activating,
      activateSubscription,
      refresh,
    }),
    [loading, trialStatus, activating, activateSubscription, refresh]
  );

  return <TrialContext.Provider value={value}>{children}</TrialContext.Provider>;
}

export function useTrial(): TrialContextValue {
  const context = useContext(TrialContext);
  if (!context) {
    throw new Error("useTrial deve ser usado dentro de um TrialProvider");
  }
  return context;
}
