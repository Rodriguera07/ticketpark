import { useEffect, useRef, useState } from "react";

/**
 * Mantém `active` verdadeiro por pelo menos `minMs` depois que ele vira
 * verdadeiro, mesmo que a condição real já tenha voltado a false antes
 * disso — usada pra telas de loading de transição rápida (checagem de
 * sessão, redirect entre rotas protegidas) que, em localhost ou numa conexão
 * boa, resolviam rápido demais pra sequer serem percebidas (o usuário via só
 * um corte seco entre uma tela e outra). Nunca adiciona espera além do
 * necessário: se a condição real já ficou ativa por mais tempo que `minMs`,
 * desativa na hora.
 */
export function useMinVisibleDuration(active: boolean, minMs: number): boolean {
  const [visible, setVisible] = useState(active);
  const activatedAtRef = useRef<number | null>(active ? Date.now() : null);

  useEffect(() => {
    if (active) {
      if (activatedAtRef.current === null) activatedAtRef.current = Date.now();
      setVisible(true);
      return;
    }

    const activatedAt = activatedAtRef.current;
    if (activatedAt === null) {
      setVisible(false);
      return;
    }

    const remaining = minMs - (Date.now() - activatedAt);
    if (remaining <= 0) {
      activatedAtRef.current = null;
      setVisible(false);
      return;
    }

    const timer = setTimeout(() => {
      activatedAtRef.current = null;
      setVisible(false);
    }, remaining);
    return () => clearTimeout(timer);
  }, [active, minMs]);

  return visible;
}
