import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { VehicleType } from "@/domain/entities/Ticket";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { FONT_WEIGHTS } from "@/presentation/theme/fonts";

interface TicketVehicleTypeSelectorProps {
  value: VehicleType;
  onChange: (type: VehicleType) => void;
  compact?: boolean;
}

const OPTIONS: { type: VehicleType; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { type: "car", label: "Carro", icon: "car-side" },
  { type: "motorcycle", label: "Moto", icon: "motorbike" },
];

// Dois cartões grandes (alvo de toque confortável, inclusive na maquininha) —
// o selecionado ganha borda azul, fundo suave e um selo de confirmação.
export function TicketVehicleTypeSelector({ value, onChange, compact = false }: TicketVehicleTypeSelectorProps) {
  return (
    <View style={styles.wrapper}>
      {OPTIONS.map((option) => {
        const isActive = option.type === value;
        return (
          <Pressable
            key={option.type}
            accessibilityRole="radio"
            accessibilityState={{ selected: isActive }}
            onPress={() => onChange(option.type)}
            style={({ pressed }) => [
              styles.option,
              compact && styles.optionCompact,
              isActive && styles.optionActive,
              pressed && styles.pressed,
            ]}
          >
            {isActive && (
              <View style={styles.check}>
                <Ionicons name="checkmark" size={12} color={ticketColors.accentText} />
              </View>
            )}
            <View style={[styles.iconCircle, compact && styles.iconCircleCompact, isActive && styles.iconCircleActive]}>
              <MaterialCommunityIcons
                name={option.icon}
                size={compact ? 24 : 30}
                color={isActive ? ticketColors.accentText : ticketColors.textMuted}
              />
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    gap: 12,
  },
  option: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.inputBackground,
  },
  optionCompact: {
    paddingVertical: 10,
    gap: 4,
    borderRadius: 14,
  },
  optionActive: {
    borderColor: ticketColors.accent,
    backgroundColor: ticketColors.accentMuted,
  },
  pressed: {
    opacity: 0.88,
  },
  check: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: ticketColors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ticketColors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircleCompact: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  iconCircleActive: {
    backgroundColor: ticketColors.accent,
  },
  label: {
    fontSize: 15,
    fontFamily: FONT_WEIGHTS.bold,
    color: ticketColors.textMuted,
  },
  labelActive: {
    color: ticketColors.accent,
  },
});
