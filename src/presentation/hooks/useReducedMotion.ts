import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * Espelha a preferência de "reduzir movimento" do sistema operacional —
 * equivalente nativo do `prefers-reduced-motion` da web. Usado pra desligar
 * animações decorativas (flutuar, pulsar) sem afetar quem depende dessa
 * preferência de acessibilidade.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduced(value);
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      setReduced(value);
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
