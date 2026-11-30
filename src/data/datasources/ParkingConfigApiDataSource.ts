import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_PARKING_CONFIG, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { authHeaders } from "@/data/services/authToken";

/**
 * A configuração foi salva neste aparelho, mas o servidor não aceitou/recebeu.
 * O app mantém o valor novo em uso (não "volta" ao anterior) e avisa o usuário.
 */
export class ParkingConfigSyncError extends Error {}

interface LocalCache {
  config: ParkingConfig;
  // false = há alteração salva só aqui, ainda não confirmada pelo servidor.
  synced: boolean;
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
      return { config: { ...DEFAULT_PARKING_CONFIG, ...parsed.config }, synced: parsed.synced !== false };
    } catch {
      return null;
    }
  }

  private async writeCache(config: ParkingConfig, synced: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(this.cacheKey, JSON.stringify({ config, synced } satisfies LocalCache));
    } catch {
      // Cache é só uma segurança extra; não deve impedir o fluxo principal.
    }
  }

  private async postToServer(config: ParkingConfig): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.requireBaseUrl()}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ resource: "parking-config", accountId: this.accountId, config }),
      });
    } catch {
      throw new ParkingConfigSyncError("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as ApiErrorBody | null;
    if (!response.ok) {
      throw new ParkingConfigSyncError(data?.error ?? "Não foi possível salvar as configurações no servidor agora.");
    }
  }

  async getConfig(): Promise<ParkingConfig> {
    const cached = await this.readCache();

    // Alteração feita aqui que o servidor ainda não confirmou: vale mais que o
    // que o servidor tem (pode estar defasado); tenta reenviar e segue.
    if (cached && !cached.synced) {
      try {
        await this.postToServer(cached.config);
        await this.writeCache(cached.config, true);
      } catch {
        // continua com o valor local; tenta de novo na próxima consulta.
      }
      return cached.config;
    }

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

    const data = (await response.json().catch(() => null)) as ({ config?: Partial<ParkingConfig> | null } & ApiErrorBody) | null;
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
      return cached?.config ?? { ...DEFAULT_PARKING_CONFIG };
    }

    const merged = { ...DEFAULT_PARKING_CONFIG, ...serverConfig };
    await this.writeCache(merged, true);
    return merged;
  }

  async saveConfig(config: ParkingConfig): Promise<void> {
    // Grava no aparelho primeiro: a alteração nunca se perde, mesmo se o
    // servidor falhar — nesse caso o erro é avisado ao usuário e o app segue
    // usando o valor novo (e reenvia na próxima consulta).
    await this.writeCache(config, false);
    await this.postToServer(config);
    await this.writeCache(config, true);
  }
}
