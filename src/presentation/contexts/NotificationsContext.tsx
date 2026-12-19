import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, PropsWithChildren } from "react";
import { AppState, AppStateStatus } from "react-native";
import { AppNotification, NotificationApiClient } from "@/data/services/NotificationApiClient";
import { useAuth } from "@/presentation/contexts/AuthContext";

const POLL_INTERVAL_MS = 60000;

const notificationApiClient = new NotificationApiClient();

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);

export function NotificationsProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const accountId = user?.id ?? null;
  const appState = useRef(AppState.currentState);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!accountId) {
      setNotifications([]);
      return;
    }
    try {
      const list = await notificationApiClient.list(accountId);
      setNotifications(list);
    } catch {
      // Falha pontual de rede: mantém a última lista carregada em vez de
      // limpar o sino, tenta de novo no próximo ciclo/poll.
    }
  }, [accountId]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  // Só busca com o app/aba em primeiro plano — corta consumo de comandos no
  // Redis em segundo plano (o listener de AppState abaixo já reconsulta uma
  // vez ao voltar pro primeiro plano).
  useEffect(() => {
    if (!accountId) return;
    const interval = setInterval(() => {
      if (appState.current !== "active") return;
      refresh();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [accountId, refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const cameToForeground = appState.current.match(/inactive|background/) && nextState === "active";
      appState.current = nextState;
      if (cameToForeground) refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const markRead = useCallback(
    async (id: string) => {
      if (!accountId) return;
      setNotifications((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
      try {
        await notificationApiClient.markRead(accountId, id);
      } catch {
        // Estado otimista já refletiu a leitura; próximo refresh reconcilia.
      }
    },
    [accountId]
  );

  const markAllRead = useCallback(async () => {
    if (!accountId) return;
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    try {
      await notificationApiClient.markAllRead(accountId);
    } catch {
      // Idem: estado otimista já aplicado, próximo refresh reconcilia.
    }
  }, [accountId]);

  const unreadCount = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);

  const value = useMemo<NotificationsContextValue>(
    () => ({ notifications, unreadCount, loading, refresh, markRead, markAllRead }),
    [notifications, unreadCount, loading, refresh, markRead, markAllRead]
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error("useNotifications deve ser usado dentro de um NotificationsProvider");
  }
  return context;
}
