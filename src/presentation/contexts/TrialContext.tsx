import { createContext, useCallback, useContext, useEffect, useMemo, useState, PropsWithChildren } from "react";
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
    (async () => {
      setLoading(true);
      await refresh();
      setLoading(false);
    })();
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
