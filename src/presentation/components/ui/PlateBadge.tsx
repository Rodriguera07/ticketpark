import { StyleSheet, Text, View } from "react-native";
import { monoFont } from "@/presentation/theme/fonts";
import { formatPlate } from "@/shared/utils/formatters";

interface PlateBadgeProps {
  plate: string;
  size?: "sm" | "md";
}

const SIZES = {
  sm: { width: 72, stripeHeight: 6, fontSize: 12, borderRadius: 6 },
  md: { width: 92, stripeHeight: 7, fontSize: 14, borderRadius: 7 },
} as const;

// Miniatura de placa Mercosul (faixa azul em cima, fundo claro, texto mono
// escuro) — usada em Histórico, Reservas e no preview do modal de nova
// reserva. Sempre plate+fundo claro independente do tema escuro do resto do
// app, porque é a representação literal de uma placa física.
export function PlateBadge({ plate, size = "md" }: PlateBadgeProps) {
  const s = SIZES[size];
  return (
    <View style={[styles.wrap, { width: s.width, borderRadius: s.borderRadius }]}>
      <View style={[styles.stripe, { height: s.stripeHeight, borderRadius: s.borderRadius }]} />
      <Text style={[styles.text, { fontSize: s.fontSize }]} numberOfLines={1}>
        {formatPlate(plate)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexShrink: 0,
    overflow: "hidden",
    backgroundColor: "#F4F6FA",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 3,
  },
  stripe: {
    width: "100%",
    backgroundColor: "#1D4ED8",
  },
  text: {
    textAlign: "center",
    color: "#0B0F17",
    fontFamily: monoFont("semibold"),
    paddingVertical: 3,
    letterSpacing: 0.4,
  },
});
