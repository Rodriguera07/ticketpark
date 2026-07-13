import { getRedis } from "./redis";

export type NotificationType =
  | "announcement"
  | "payment_confirmed"
  | "trial_ending"
  | "subscription_expiring"
  | "subscription_expired";

export interface StoredNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

const MAX_STORED = 50;

function keyFor(accountId: string): string {
  return `ticketpark:notifications:${accountId}`;
}

export async function getNotifications(accountId: string): Promise<StoredNotification[]> {
  const stored = await getRedis().get<StoredNotification[]>(keyFor(accountId));
  return stored ?? [];
}

export async function saveNotifications(accountId: string, notifications: StoredNotification[]): Promise<void> {
  const trimmed = [...notifications]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, MAX_STORED);
  await getRedis().set(keyFor(accountId), trimmed);
}

/**
 * Insere só se ainda não existir uma notificação com esse id — é o que
 * permite chamar isso a cada GET sem duplicar avisos (ids são determinísticos
 * por evento: um por anúncio, um por dia restante de trial, um por vencimento
 * de assinatura etc.).
 */
export async function addNotificationIfAbsent(accountId: string, notification: StoredNotification): Promise<void> {
  const current = await getNotifications(accountId);
  if (current.some((item) => item.id === notification.id)) return;
  await saveNotifications(accountId, [notification, ...current]);
}
