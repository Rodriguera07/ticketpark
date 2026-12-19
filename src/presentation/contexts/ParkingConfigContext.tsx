import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus } from "react-native";
import { DEFAULT_PARKING_CONFIG, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { GetParkingConfigUseCase } from "@/domain/usecases/GetParkingConfigUseCase";
import { UpdateParkingConfigUseCase } from "@/domain/usecases/UpdateParkingConfigUseCase";
import { ParkingConfigApiDataSource, ParkingConfigSyncError } from "@/data/datasources/ParkingConfigApiDataSource";
import { ParkingConfigRepositoryImpl } from "@/data/repositories/ParkingConfigRepositoryImpl";
import { useAuth } from "@/presentation/contexts/AuthContext";

// Reconsulta em segundo plano bem mais espaçada que tickets (5s) ou reservas
// (20s) — ao contrário deles, configuração do pátio é editada manualmente em
// Ajustes, não várias vezes por minuto, então não precisa do mesmo
// imediatismo; só o suficiente pra um nome/tarifa trocado num dispositivo
// aparecer no outro sem precisar fechar e abrir o app.
const PARKING_CONFIG_POLL_INTERVAL_MS = 30000;

function buildUseCases(accountId: string) {
  const parkingConfigRepository = new ParkingConfigRepositoryImpl(new ParkingConfigApiDataSource(accountId));
  return {
    getParkingConfigUseCase: new GetParkingConfigUseCase(parkingConfigRepository),
    updateParkingConfigUseCase: new UpdateParkingConfigUseCase(parkingConfigRepository),
  };
}

interface ParkingConfigContextValue {
  config: ParkingConfig;
  loading: boolean;
  saving: boolean;
  updateConfig: (config: ParkingConfig) => Promise<void>;
}

const ParkingConfigContext = createContext<ParkingConfigContextValue | undefined>(undefined);

export function ParkingConfigProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const accountId = user?.id ?? null;
  const appState = useRef(AppState.currentState);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<ParkingConfig>(DEFAULT_PARKING_CONFIG);

  // O provider só é montado dentro da área "(tabs)", já protegida por login
  // (ver app/_layout.tsx), então accountId está presente na prática — o null
  // só cobre o instante entre logout e o redirecionamento para /auth.
  const useCases = useMemo(() => (accountId ? buildUseCases(accountId) : null), [accountId]);

  const refresh = useCallback(async () => {
    if (!useCases) return;
    const stored = await useCases.getParkingConfigUseCase.execute();
    setConfig(stored);
  }, [useCases]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  // Reconsulta quando o app volta pro primeiro plano, pra trazer uma mudança
  // feita em outro dispositivo/aba logado na mesma conta enquanto este estava
  // em segundo plano (o backend é compartilhado, mas não há realtime).
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const cameToForeground = appState.current.match(/inactive|background/) && nextState === "active";
      appState.current = nextState;
      if (cameToForeground) {
        refresh().catch(() => {});
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  // Poll em segundo plano — cobre o caso de duas telas já ativas ao mesmo
  // tempo (ex: celular e navegador lado a lado), onde o listener de AppState
  // acima nunca dispara em nenhum dos dois.
  // Só busca com o app/aba em primeiro plano — corta consumo de comandos no
  // Redis em segundo plano sem perder a sincronização (o listener de
  // AppState acima já reconsulta uma vez ao voltar pro primeiro plano).
  useEffect(() => {
    if (!useCases) return;
    const interval = setInterval(() => {
      if (appState.current !== "active") return;
      refresh().catch(() => {});
    }, PARKING_CONFIG_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [useCases, refresh]);

  const updateConfig = useCallback(
    async (next: ParkingConfig) => {
      if (!useCases) return;
      setSaving(true);
      try {
        const saved = await useCases.updateParkingConfigUseCase.execute(next);
        setConfig(saved);
      } catch (error) {
        // Salvo no aparelho, só o envio ao servidor falhou: mantém o valor novo
        // em uso (sem "voltar" ao antigo) e deixa a tela avisar.
        if (error instanceof ParkingConfigSyncError) setConfig(next);
        throw error;
      } finally {
        setSaving(false);
      }
    },
    [useCases]
  );

  const value = useMemo<ParkingConfigContextValue>(
    () => ({ config, loading, saving, updateConfig }),
    [config, loading, saving, updateConfig]
  );

  return <ParkingConfigContext.Provider value={value}>{children}</ParkingConfigContext.Provider>;
}

export function useParkingConfig(): ParkingConfigContextValue {
  const context = useContext(ParkingConfigContext);
  if (!context) {
    throw new Error("useParkingConfig deve ser usado dentro de um ParkingConfigProvider");
  }
  return context;
}
