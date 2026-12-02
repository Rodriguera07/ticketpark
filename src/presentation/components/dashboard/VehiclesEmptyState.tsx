import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";

interface VehiclesEmptyStateProps {
  // "no-vehicles": pátio realmente vazio — oferece a ação de registrar
  // entrada. "no-results": busca sem resultado — só o texto, registrar
  // entrada não resolve o problema do usuário nesse caso.
  variant: "no-vehicles" | "no-results";
  style?: ViewStyle;
}

export function VehiclesEmptyState({ variant, style }: VehiclesEmptyStateProps) {
  const isEmptyLot = variant === "no-vehicles";

  return (
    <View style={[styles.card, style]}>
      <View style={styles.iconBadge}>
        <Ionicons name={isEmptyLot ? "car-outline" : "search-outline"} size={26} color={ticketColors.textFaint} />
      </View>
      <Text style={styles.title}>{isEmptyLot ? "Nenhum veículo no pátio" : "Nenhum veículo encontrado"}</Text>
      {isEmptyLot && (
        <>
          <Text style={styles.subtitle}>Registre a entrada de um veículo para começar a acompanhar o pátio.</Text>
          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={() => router.push("/(tabs)/entrada")}
          >
            <Ionicons name="add" size={18} color={ticketColors.accentText} />
            <Text style={styles.buttonLabel}>Registrar entrada</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ticketColors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    paddingVertical: 40,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 6,
    ...cardShadow,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: ticketColors.grayBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 15,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textFaint,
    textAlign: "center",
    maxWidth: 280,
    marginBottom: 4,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: ticketColors.accent,
    borderRadius: radius.sm,
    paddingHorizontal: 18,
    height: 44,
    marginTop: 6,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
});
