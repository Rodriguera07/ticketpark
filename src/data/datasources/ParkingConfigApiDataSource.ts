import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_PARKING_CONFIG, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { authHeaders } from "@/data/services/authToken";

/**
 * A configuração foi salva neste aparelho, mas o servidor não aceitou/recebeu.
 * O app mantém o valor novo em uso (não "volta" ao anterior) e avisa o usuário.
 */
export class ParkingConfigSyncError extends Error {}

/** Sinal interno de conflito de versão (lock otimista, ver server/lib/casStore.ts) —
 * nunca escapa desta classe: `saveConfig`/`getConfig` sempre reagem reenviando com a
 * versão atual ou convertendo em `ParkingConfigSyncError` depois de esgotar tentativas. */
class ParkingConfigVersionConflictError extends Error {
  constructor(public readonly currentVersion: number) {
    super("A configuração foi alterada por outro dispositivo nesse meio tempo.");
    this.name = "ParkingConfigVersionConflictError";
  }
}

const MAX_SAVE_ATTEMPTS = 5;

interface LocalCache {
  config: ParkingConfig;
  // false = há alteração salva só aqui, ainda não confirmada pelo servidor.
  synced: boolean;
  // Versão do servidor em que esse `config` se baseou — usada como
  // `expectedVersion` na próxima tentativa de gravação (lock otimista).
  // 0 pra cache salvo antes dessa versão do app existir.
  version: number;
}

interface ApiErrorBody {
  error?: string;
}

/**
 * Configuração do pátio centralizada no backend (server/api/tickets,
 * ?resource=parking-config), por conta — ao contrário do antigo
 * ParkingConfigLocalDataSource, que guardava nome/tarifas/CNPJ isolados por
 * navegador/aparelho no AsyncStorage, fazendo uma alteração feita no celular
 * nunca aparecer no app web logado na mesma conta (e vice-versa).
 */
export class ParkingConfigApiDataSource {
  constructor(
    private readonly accountId: string,
    private readonly apiBaseUrl: string | undefined = process.env.EXPO_PUBLIC_PAYMENT_API_URL
  ) {}

  // Sobe a cada gravação: uma leitura iniciada antes dela traz o valor antigo e
  // não pode desfazer o que acabou de ser salvo.
  private saveCount = 0;

  private requireBaseUrl(): string {
    if (!this.apiBaseUrl) {
      throw new Error("Servidor não configurado (EXPO_PUBLIC_PAYMENT_API_URL ausente).");
    }
    return this.apiBaseUrl;
  }

  private get cacheKey(): string {
    return `@ticketpark:parking_config:${this.accountId}`;
  }

  private async readCache(): Promise<LocalCache | null> {
    try {
      const raw = await AsyncStorage.getItem(this.cacheKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<LocalCache>;
      if (!parsed.config || typeof parsed.config !== "object") return null;
      return {
        config: { ...DEFAULT_PARKING_CONFIG, ...parsed.config },
        synced: parsed.synced !== false,
        version: typeof parsed.version === "number" ? parsed.version : 0,
      };
    } catch {
      return null;
    }
  }

  private async writeCache(config: ParkingConfig, synced: boolean, version: number): Promise<void> {
    try {
      await AsyncStorage.setItem(this.cacheKey, JSON.stringify({ config, synced, version } satisfies LocalCache));
    } catch {
      // Cache é só uma segurança extra; não deve impedir o fluxo principal.
    }
  }

  /** Grava só se `expectedVersion` ainda bater com a versão atual no servidor — lock
   * otimista (ver server/lib/casStore.ts). Em conflito (409), lança
   * `ParkingConfigVersionConflictError` com a versão real, pra `postWithRetry` reenviar. */
  private async postToServer(config: ParkingConfig, expectedVersion: number): Promise<number> {
    let response: Response;
    try {
      response = await fetch(`${this.requireBaseUrl()}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ resource: "parking-config", accountId: this.accountId, config, expectedVersion }),
      });
    } catch {
      throw new ParkingConfigSyncError("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as ({ version?: number } & ApiErrorBody) | null;

    if (response.status === 409) {
      throw new ParkingConfigVersionConflictError(data?.version ?? expectedVersion);
    }
    if (!response.ok) {
      throw new ParkingConfigSyncError(data?.error ?? "Não foi possível salvar as configurações no servidor agora.");
    }
    return data?.version ?? expectedVersion + 1;
  }

  /**
   * Reenvia o MESMO `config` (o rascunho local, que por design vale mais que
   * o servidor até ser confirmado — ver `getConfig`) com a versão mais
   * recente sempre que o servidor sinalizar conflito, em vez de descartar a
   * edição do usuário. Esgotadas as tentativas, converte em
   * `ParkingConfigSyncError` — o chamador já sabe lidar com isso.
   */
  private async postWithRetry(config: ParkingConfig, expectedVersion: number): Promise<number> {
    let version = expectedVersion;
    for (let attempt = 1; attempt <= MAX_SAVE_ATTEMPTS; attempt++) {
      try {
        return await this.postToServer(config, version);
      } catch (error) {
        if (error instanceof ParkingConfigVersionConflictError && attempt < MAX_SAVE_ATTEMPTS) {
          version = error.currentVersion;
          continue;
        }
        if (error instanceof ParkingConfigVersionConflictError) {
          throw new ParkingConfigSyncError("Não foi possível salvar as configurações no servidor agora.");
        }
        throw error;
      }
    }
    // Inalcançável: o loop acima sempre retorna ou lança antes de terminar.
    throw new ParkingConfigSyncError("Não foi possível salvar as configurações no servidor agora.");
  }

  async getConfig(): Promise<ParkingConfig> {
    const cached = await this.readCache();

    // Alteração feita aqui que o servidor ainda não confirmou: vale mais que o
    // que o servidor tem (pode estar defasado); tenta reenviar e segue.
    if (cached && !cached.synced) {
      try {
        const version = await this.postWithRetry(cached.config, cached.version);
        await this.writeCache(cached.config, true, version);
      } catch {
        // continua com o valor local; tenta de novo na próxima consulta.
      }
      return cached.config;
    }

    const savesBefore = this.saveCount;
    let response: Response;
    try {
      response = await fetch(
        `${this.requireBaseUrl()}/api/tickets?resource=parking-config&accountId=${encodeURIComponent(this.accountId)}`,
        { headers: await authHeaders() }
      );
    } catch {
      if (cached) return cached.config;
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as
      | ({ config?: Partial<ParkingConfig> | null; version?: number } & ApiErrorBody)
      | null;
    if (savesBefore !== this.saveCount) {
      const latest = await this.readCache();
      if (latest) return latest.config;
    }
    if (!response.ok) {
      if (cached) return cached.config;
      throw new Error(data?.error ?? "Não foi possível carregar as configurações agora.");
    }

    // Servidor sem suporte a este recurso (versão antiga) responde com outra
    // coisa (ex.: lista de veículos) e nenhum campo `config`; `null` = conta que
    // nunca salvou. Nos dois casos nunca sobrescreve o que há no aparelho com o
    // padrão — era isso que "desfazia" os ajustes salvos.
    const serverConfig = data && typeof data.config === "object" && data.config !== null ? data.config : null;
    if (!serverConfig) {
      // Resposta sem o campo `config` = servidor em versão antiga, não uma conta
      // sem ajustes. Usar o padrão aqui cobraria o preço errado.
      if (!cached && (!data || !("config" in data))) {
        throw new Error("Não foi possível carregar as tarifas agora.");
      }
      return cached?.config ?? { ...DEFAULT_PARKING_CONFIG };
    }

    const merged = { ...DEFAULT_PARKING_CONFIG, ...serverConfig };
    await this.writeCache(merged, true, data?.version ?? 0);
    return merged;
  }

  async saveConfig(config: ParkingConfig): Promise<void> {
    this.saveCount += 1;
    const cached = await this.readCache();
    const expectedVersion = cached?.version ?? 0;
    // Grava no aparelho primeiro: a alteração nunca se perde, mesmo se o
    // servidor falhar — nesse caso o erro é avisado ao usuário e o app segue
    // usando o valor novo (e reenvia na próxima consulta).
    await this.writeCache(config, false, expectedVersion);
    const version = await this.postWithRetry(config, expectedVersion);
    await this.writeCache(config, true, version);
  }
}
