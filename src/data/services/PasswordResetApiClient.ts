// Só serve pra mandar/conferir o código de verificação por e-mail — a troca
// da senha em si acontece via /api/password-reset (ver
// AuthApiDataSource.resetPassword). Reaproveita o mesmo backend (server/) e
// a mesma env var do fluxo de pagamento — é o mesmo deploy.
export class PasswordResetNotConfiguredError extends Error {
  constructor() {
    super("Recuperação por e-mail ainda não configurada.");
    this.name = "PasswordResetNotConfiguredError";
  }
}

export class PasswordResetApiClient {
  constructor(private readonly apiBaseUrl: string | undefined = process.env.EXPO_PUBLIC_PAYMENT_API_URL) {}

  private requireBaseUrl(): string {
    if (!this.apiBaseUrl) {
      throw new Error("Servidor não configurado (EXPO_PUBLIC_PAYMENT_API_URL ausente).");
    }
    return this.apiBaseUrl;
  }

  async requestCode(email: string): Promise<void> {
    const response = await fetch(`${this.requireBaseUrl()}/api/password-reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request", email }),
    });

    if (!response.ok) {
      const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
      if (errorBody?.error === "not_configured") {
        throw new PasswordResetNotConfiguredError();
      }
      throw new Error(errorBody?.error ?? "Não foi possível enviar o código agora.");
    }
  }

  /**
   * O resetTicket devolvido aqui prova, pro endpoint de reset, que quem está
   * pedindo a troca de senha realmente conferiu o código enviado por
   * e-mail — sem ele, a troca de senha aceitaria qualquer e-mail sem nunca
   * checar o código (falha de segurança já corrigida no servidor).
   */
  async verifyCode(email: string, code: string): Promise<{ verified: boolean; resetTicket: string | null }> {
    const response = await fetch(`${this.requireBaseUrl()}/api/password-reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", email, code }),
    });

    if (!response.ok) {
      throw new Error("Não foi possível verificar o código agora.");
    }

    const data = (await response.json()) as { verified: boolean; resetTicket?: string };
    return { verified: data.verified, resetTicket: data.resetTicket ?? null };
  }
}
