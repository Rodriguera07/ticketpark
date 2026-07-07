import { createContext, useContext, PropsWithChildren } from "react";

interface ResponsiveLayoutContextValue {
  // Sidebar fixa vs. menu hamburguer na área (tabs) da web — só varia nessa
  // área, então quem quiser esse dado fora dela deve calcular por conta.
  isWideWeb: boolean;
}

const ResponsiveLayoutContext = createContext<ResponsiveLayoutContextValue | undefined>(undefined);

export function ResponsiveLayoutProvider({ isWideWeb, children }: PropsWithChildren<{ isWideWeb: boolean }>) {
  return <ResponsiveLayoutContext.Provider value={{ isWideWeb }}>{children}</ResponsiveLayoutContext.Provider>;
}

export function useResponsiveLayout(): ResponsiveLayoutContextValue {
  const context = useContext(ResponsiveLayoutContext);
  if (!context) {
    throw new Error("useResponsiveLayout deve ser usado dentro de um ResponsiveLayoutProvider");
  }
  return context;
}
