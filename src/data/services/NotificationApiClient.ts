import { authHeaders } from "@/data/services/authToken";

export type NotificationType =
  | "announcement"
  | "payment_confirmed"
  | "trial_ending"
  | "subscription_expiring"
  | "subscription_expired";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

/** Fala com server/api/notifications — mesmo backend dos tickets/assinatura. */
export class NotificationApiClient {
  constructor(private readonly apiBaseUrl: string | undefined = process.env.EXPO_PUBLIC_PAYMENT_API_URL) {}

  private requireBaseUrl(): string {
    if (!this.apiBaseUrl) {
      throw new Error("Servidor não configurado (EXPO_PUBLIC_PAYMENT_API_URL ausente).");
    }
    return this.apiBaseUrl;
  }

  async list(accountId: string): Promise<AppNotification[]> {
    const response = await fetch(
      `${this.requireBaseUrl()}/api/notifications?accountId=${encodeURIComponent(accountId)}`,
      { headers: await authHeaders() }
    );
    if (!response.ok) {
      throw new Error("Não foi possível carregar as notificações agora.");
    }
    const data = (await response.json()) as { notifications: AppNotification[] };
    return data.notifications;
  }

  async markRead(accountId: string, id: string): Promise<AppNotification[]> {
    const response = await fetch(`${this.requireBaseUrl()}/api/notifications`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ accountId, id }),
    });
    if (!response.ok) {
      throw new Error("Não foi possível atualizar a notificação agora.");
    }
    const data = (await response.json()) as { notifications: AppNotification[] };
    return data.notifications;
  }

  async markAllRead(accountId: string): Promise<AppNotification[]> {
    const response = await fetch(`${this.requireBaseUrl()}/api/notifications`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ accountId, markAllRead: true }),
    });
    if (!response.ok) {
      throw new Error("Não foi possível atualizar as notificações agora.");
    }
    const data = (await response.json()) as { notifications: AppNotification[] };
    return data.notifications;
  }
}
