import { createContext, useCallback, useContext, useEffect, useMemo, useState, PropsWithChildren } from "react";
import { DEFAULT_PARKING_CONFIG, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { GetParkingConfigUseCase } from "@/domain/usecases/GetParkingConfigUseCase";
import { UpdateParkingConfigUseCase } from "@/domain/usecases/UpdateParkingConfigUseCase";
import { ParkingConfigLocalDataSource } from "@/data/datasources/ParkingConfigLocalDataSource";
import { ParkingConfigRepositoryImpl } from "@/data/repositories/ParkingConfigRepositoryImpl";

// Composition root simples (sem container de DI, escopo do app não justifica).
const parkingConfigRepository = new ParkingConfigRepositoryImpl(new ParkingConfigLocalDataSource());
const getParkingConfigUseCase = new GetParkingConfigUseCase(parkingConfigRepository);
const updateParkingConfigUseCase = new UpdateParkingConfigUseCase(parkingConfigRepository);

interface ParkingConfigContextValue {
  config: ParkingConfig;
  loading: boolean;
  saving: boolean;
  updateConfig: (config: ParkingConfig) => Promise<void>;
}

const ParkingConfigContext = createContext<ParkingConfigContextValue | undefined>(undefined);

export function ParkingConfigProvider({ children }: PropsWithChildren) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<ParkingConfig>(DEFAULT_PARKING_CONFIG);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const stored = await getParkingConfigUseCase.execute();
      setConfig(stored);
      setLoading(false);
    })();
  }, []);

  const updateConfig = useCallback(async (next: ParkingConfig) => {
    setSaving(true);
    try {
      const saved = await updateParkingConfigUseCase.execute(next);
      setConfig(saved);
    } finally {
      setSaving(false);
    }
  }, []);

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
