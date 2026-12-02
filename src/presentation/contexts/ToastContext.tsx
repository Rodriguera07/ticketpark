import { createContext, useCallback, useContext, useMemo, useRef, useState, PropsWithChildren } from "react";
import { Toast, ToastAction, ToastTone } from "@/presentation/components/Toast";

const TOAST_DURATION_MS = 3200;
// Toast com ação (ex: "Desfazer") fica mais tempo na tela — precisa de
// tempo real pra ler e decidir, não só constatar o que aconteceu.
const TOAST_WITH_ACTION_DURATION_MS = 4000;

interface ToastContextValue {
  /** Mostra uma notificação flutuante não-bloqueante (some sozinha). */
  showToast: (message: string, tone?: ToastTone, action?: ToastAction) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: PropsWithChildren) {
  const [toast, setToast] = useState<{ message: string; tone: ToastTone; action?: ToastAction } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, tone: ToastTone = "success", action?: ToastAction) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, tone, action });
    timerRef.current = setTimeout(() => setToast(null), action ? TOAST_WITH_ACTION_DURATION_MS : TOAST_DURATION_MS);
  }, []);

  const value = useMemo<ToastContextValue>(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toast visible={toast != null} message={toast?.message ?? ""} tone={toast?.tone ?? "success"} action={toast?.action} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast deve ser usado dentro de um ToastProvider");
  }
  return context;
}
