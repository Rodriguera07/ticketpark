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
// Enquanto as tarifas não carregaram nenhuma vez, tenta de novo bem mais rápido.
const PARKING_CONFIG_RETRY_INTERVAL_MS = 5000;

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
  /** false até as tarifas reais da conta carregarem (até lá `config` é só o padrão de fábrica). */
  ready: boolean;
  /** Devolve as tarifas reais, buscando se ainda não carregaram; lança se não conseguir. */
  ensureConfig: () => Promise<ParkingConfig>;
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

  // Conta cujas tarifas já foram carregadas de verdade. Sem isso, uma falha de
  // rede ao abrir o app deixava o padrão de fábrica valendo como se fosse a
  // tarifa da conta — e a saída era cobrada com o preço errado.
  const [readyAccountId, setReadyAccountId] = useState<string | null>(null);
  const ready = accountId !== null && readyAccountId === accountId;

  const loadConfig = useCallback(async (): Promise<ParkingConfig> => {
    if (!useCases) throw new Error("Nenhuma conta autenticada para carregar as tarifas.");
    const stored = await useCases.getParkingConfigUseCase.execute();
    setConfig(stored);
    setReadyAccountId(accountId);
    return stored;
  }, [useCases, accountId]);

  const refresh = useCallback(async () => {
    if (!useCases) return;
    await loadConfig();
  }, [useCases, loadConfig]);

  const ensureConfig = useCallback(async () => {
    if (ready) return config;
    try {
      return await loadConfig();
    } catch {
      throw new Error("As tarifas do pátio ainda não carregaram. Verifique a internet e tente de novo.");
    }
  }, [ready, config, loadConfig]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await refresh().catch(() => {});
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
    }, ready ? PARKING_CONFIG_POLL_INTERVAL_MS : PARKING_CONFIG_RETRY_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [useCases, refresh, ready]);

  const updateConfig = useCallback(
    async (next: ParkingConfig) => {
      if (!useCases) return;
      if (!ready) {
        // Salvar agora gravaria o padrão de fábrica por cima das tarifas reais.
        throw new Error("As configurações ainda não carregaram. Aguarde um instante e tente de novo.");
      }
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
    [useCases, ready]
  );

  const value = useMemo<ParkingConfigContextValue>(
    () => ({ config, loading, ready, ensureConfig, saving, updateConfig }),
    [config, loading, ready, ensureConfig, saving, updateConfig]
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
