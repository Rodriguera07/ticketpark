import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { requireAuth } from "../lib/auth";
import { getAccountById } from "../lib/accountStore";
import { getSubscriptionRecord } from "../lib/subscriptionStore";
import { ANNOUNCEMENTS } from "../lib/announcements";
import { addNotificationIfAbsent, getNotifications, saveNotifications } from "../lib/notificationStore";

// Mantido em sincronia manual com src/domain/entities/Subscription.ts (o
// server não importa código de src/, bundles/targets separados).
const TRIAL_DURATION_DAYS = 7;
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const EXPIRING_SOON_DAYS = 3;
const BILLING_NOTICES_ENABLED: boolean = false;

/**
 * Gera (de forma idempotente, via addNotificationIfAbsent) os avisos
 * automáticos de trial/assinatura na hora da consulta — sem cron job. Cada
 * id é determinístico por evento (dia restante de trial, ciclo de
 * assinatura), então chamar isso em todo GET nunca duplica aviso.
 */
async function syncNotifications(accountId: string): Promise<void> {
  for (const announcement of ANNOUNCEMENTS) {
    await addNotificationIfAbsent(accountId, {
      id: announcement.id,
      type: "announcement",
      title: announcement.title,
      message: announcement.message,
      createdAt: announcement.publishedAt,
      read: false,
    });
  }

  // Sem cobrança de assinatura (uso pessoal, ver lib/entitlement.ts): não avisa
  // que o "período grátis acabou".
  if (!BILLING_NOTICES_ENABLED) return;

  const subscription = await getSubscriptionRecord(accountId);
  const now = Date.now();
  const isSubscriptionValid =
    subscription.isActive && (subscription.expiresAt === null || new Date(subscription.expiresAt).getTime() > now);

  if (isSubscriptionValid && subscription.expiresAt) {
    const daysRemaining = Math.ceil((new Date(subscription.expiresAt).getTime() - now) / MS_PER_DAY);
    if (daysRemaining <= EXPIRING_SOON_DAYS) {
      await addNotificationIfAbsent(accountId, {
        id: `sub-expiring-${accountId}-${subscription.expiresAt}`,
        type: "subscription_expiring",
        title: "Sua assinatura vence em breve",
        message: `Sua assinatura vence em ${daysRemaining} dia${daysRemaining === 1 ? "" : "s"}. Renove para não perder o acesso.`,
        createdAt: new Date().toISOString(),
        read: false,
      });
    }
    return;
  }

  if (!isSubscriptionValid && subscription.planId && subscription.expiresAt) {
    // Já teve assinatura ativa e ela venceu.
    await addNotificationIfAbsent(accountId, {
      id: `sub-expired-${accountId}-${subscription.expiresAt}`,
      type: "subscription_expired",
      title: "Sua assinatura venceu",
      message: "Renove sua assinatura para continuar usando o TicketPark.",
      createdAt: new Date().toISOString(),
      read: false,
    });
    return;
  }

  const account = await getAccountById(accountId);
  if (!account) return;

  const daysElapsed = Math.floor((now - new Date(account.createdAt).getTime()) / MS_PER_DAY);
  const daysRemaining = TRIAL_DURATION_DAYS - daysElapsed;

  if (daysRemaining < 0) {
    await addNotificationIfAbsent(accountId, {
      id: `trial-expired-${accountId}`,
      type: "trial_ending",
      title: "Seu período grátis acabou",
      message: "Assine o plano mensal para continuar usando o TicketPark.",
      createdAt: new Date().toISOString(),
      read: false,
    });
  } else if (daysRemaining <= EXPIRING_SOON_DAYS) {
    await addNotificationIfAbsent(accountId, {
      id: `trial-remaining-${accountId}-${daysRemaining}`,
      type: "trial_ending",
      title: daysRemaining === 0 ? "Seu período grátis termina hoje" : `Faltam ${daysRemaining} dia${daysRemaining === 1 ? "" : "s"} do seu período grátis`,
      message: "Assine o plano mensal para não perder o acesso ao TicketPark.",
      createdAt: new Date().toISOString(),
      read: false,
    });
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method === "GET") {
    const claimed = req.query.accountId;
    const accountId = requireAuth(req, res, typeof claimed === "string" ? claimed : null);
    if (!accountId) return;

    try {
      await syncNotifications(accountId);
      const notifications = await getNotifications(accountId);
      res.status(200).json({ notifications });
    } catch (error) {
      sendServerError(res, error, "Erro inesperado ao consultar notificações");
    }
    return;
  }

  if (req.method === "POST") {
    const { accountId: claimed, id, markAllRead } = (req.body ?? {}) as {
      accountId?: string;
      id?: string;
      markAllRead?: boolean;
    };
    const accountId = requireAuth(req, res, claimed ?? null);
    if (!accountId) return;

    try {
      const notifications = await getNotifications(accountId);
      const updated = markAllRead
        ? notifications.map((item) => ({ ...item, read: true }))
        : notifications.map((item) => (item.id === id ? { ...item, read: true } : item));
      await saveNotifications(accountId, updated);
      res.status(200).json({ notifications: updated });
    } catch (error) {
      sendServerError(res, error, "Erro inesperado ao atualizar notificações");
    }
    return;
  }

  res.status(405).json({ error: "Método não permitido" });
}
