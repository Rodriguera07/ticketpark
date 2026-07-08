// Só serve pra mandar/conferir o código de verificação por e-mail — a troca
// da senha em si continua 100% local (ver AuthLocalDataSource.resetPassword),
// já que as contas nunca saem do dispositivo. Reaproveita o mesmo backend
// (server/) e a mesma env var do fluxo de pagamento — é o mesmo deploy.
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
    const response = await fetch(`${this.requireBaseUrl()}/api/request-password-reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
      if (errorBody?.error === "not_configured") {
        throw new PasswordResetNotConfiguredError();
      }
      throw new Error(errorBody?.error ?? "Não foi possível enviar o código agora.");
    }
  }

  async verifyCode(email: string, code: string): Promise<boolean> {
    const response = await fetch(`${this.requireBaseUrl()}/api/verify-password-reset-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code }),
    });

    if (!response.ok) {
      throw new Error("Não foi possível verificar o código agora.");
    }

    const data = (await response.json()) as { verified: boolean };
    return data.verified;
  }
}
