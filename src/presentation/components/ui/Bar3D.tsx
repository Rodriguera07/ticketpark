import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

interface Bar3DProps {
  /** 0-100 — espera um container pai com altura fixa (a barra usa height:"N%"). */
  heightPercent: number;
  /** "on" = destacada (hover/seleção), "dim" = esmaecida (outra barra em destaque). */
  state?: "default" | "on" | "dim";
  bodyColors?: readonly [string, string];
  topColor?: string;
  sideColor?: string;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_BODY: readonly [string, string] = ["#FFC864", "#E8662A"];
const DEFAULT_TOP = "#FFE3A8";
const DEFAULT_SIDE = "#9E4316";
const BEVEL = 6;

/**
 * Barra de gráfico com bisel 3D (topo + lateral inclinados), imitando o
 * efeito de `::before`/`::after` com `skewX`/`skewY` da referência CSS — RN
 * não tem pseudo-elementos nem `transform-origin`, então os biséis aqui são
 * Views reais, finas (BEVEL=6px), com skew a partir do centro (a diferença
 * visual numa tira tão fina é desprezível). "on"/"dim" aproximam os filtros
 * `brightness`/`saturate` da referência via opacidade, já que RN não tem
 * filtro de imagem equivalente.
 */
export function Bar3D({ heightPercent, state = "default", bodyColors = DEFAULT_BODY, topColor = DEFAULT_TOP, sideColor = DEFAULT_SIDE, style }: Bar3DProps) {
  return (
    <View
      style={[
        styles.wrap,
        { height: `${Math.max(0, Math.min(100, heightPercent))}%` },
        state === "dim" && styles.dim,
        style,
      ]}
    >
      <LinearGradient colors={bodyColors} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[styles.body, state === "on" && styles.bodyOn]} />
      <View style={[styles.top, { backgroundColor: topColor, transform: [{ skewX: "-45deg" }] }]} />
      <View style={[styles.side, { backgroundColor: sideColor, transform: [{ skewY: "-45deg" }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "relative",
    width: "100%",
  },
  body: {
    flex: 1,
    borderRadius: 2,
  },
  bodyOn: {
    shadowColor: "#FFAA50",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 14,
  },
  top: {
    position: "absolute",
    left: 0,
    right: 0,
    top: -BEVEL,
    height: BEVEL,
  },
  side: {
    position: "absolute",
    top: 0,
    right: -BEVEL,
    width: BEVEL,
    height: "100%",
  },
  dim: {
    opacity: 0.4,
  },
});
