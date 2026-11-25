import { PropsWithChildren } from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  PAGE_GRADIENT_COLORS,
  PAGE_GRADIENT_LOCATIONS,
  PAGE_GRADIENT_START,
  PAGE_GRADIENT_END,
} from "@/presentation/theme/ticketPalette";

interface PageBackgroundProps {
  style?: StyleProp<ViewStyle>;
}

// Canvas de fundo compartilhado por toda tela do app (login, painel, ajustes
// etc.) — substitui o antigo `backgroundColor: ticketColors.pageBackground`
// sólido por um gradiente sutil, mantendo os cards brancos de cada tela
// intactos por cima.
export function PageBackground({ style, children }: PropsWithChildren<PageBackgroundProps>) {
  return (
    <LinearGradient
      colors={PAGE_GRADIENT_COLORS}
      locations={PAGE_GRADIENT_LOCATIONS}
      start={PAGE_GRADIENT_START}
      end={PAGE_GRADIENT_END}
      style={[styles.fill, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
