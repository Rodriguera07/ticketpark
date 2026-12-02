import { ReactNode } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

interface ThermalReceiptProps {
  width: number;
  height: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Papel de comprovante térmico com borda serrilhada embaixo — a referência
 * CSS usa `mask: conic-gradient(...)` pra recortar o zigue-zague; RN não tem
 * mask, então o contorno (incluindo o dente de serra) é desenhado como um
 * único `Path` SVG preenchido, com o conteúdo (`children`) por cima em
 * posição absoluta. Usado no ticket flutuante do Login e nos recibos de
 * Relatórios/Reservas (parametrizado por quem chama).
 */
export function ThermalReceipt({ width, height, children, style }: ThermalReceiptProps) {
  return (
    <View style={[{ width, height }, style]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFillObject}>
        <Path d={buildReceiptPath(width, height)} fill="#FFFFFF" />
      </Svg>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const RADIUS = 10;
const TOOTH = 12;

function buildReceiptPath(width: number, height: number): string {
  const toothHeight = TOOTH * 0.55;
  const zigzagTop = height - toothHeight;

  let d = `M ${RADIUS} 0 L ${width - RADIUS} 0 Q ${width} 0 ${width} ${RADIUS} L ${width} ${zigzagTop} `;

  let x = width;
  let down = true;
  while (x > 0) {
    const nextX = Math.max(0, x - TOOTH / 2);
    const y = down ? height : zigzagTop;
    d += `L ${nextX} ${y} `;
    x = nextX;
    down = !down;
  }

  d += `L 0 ${RADIUS} Q 0 0 ${RADIUS} 0 Z`;
  return d;
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
  },
});
