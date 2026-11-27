import { DEFAULT_PARKING_CONFIG, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { authHeaders } from "@/data/services/authToken";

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

  async getConfig(): Promise<ParkingConfig> {
    let response: Response;
    try {
      response = await fetch(
        `${this.requireBaseUrl()}/api/tickets?resource=parking-config&accountId=${encodeURIComponent(this.accountId)}`,
        { headers: await authHeaders() }
      );
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as ({ config: Partial<ParkingConfig> | null } & ApiErrorBody) | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível carregar as configurações agora.");
    }
    // `config` vem null numa conta que nunca salvou nada ainda — o default
    // preenche os campos que faltarem, igual o antigo data source local fazia.
    return { ...DEFAULT_PARKING_CONFIG, ...(data?.config ?? {}) };
  }

  async saveConfig(config: ParkingConfig): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${this.requireBaseUrl()}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ resource: "parking-config", accountId: this.accountId, config }),
      });
    } catch {
      throw new Error("Não foi possível conectar ao servidor. Verifique sua internet.");
    }

    const data = (await response.json().catch(() => null)) as ApiErrorBody | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível salvar as configurações agora.");
    }
  }
}
