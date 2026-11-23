import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { FONT_WEIGHTS } from "@/presentation/theme/fonts";

export interface TicketSegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

interface TicketSegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: TicketSegmentedOption<T>[];
}

// Seletor genérico de 2+ opções, no mesmo visual do TicketVehicleTypeSelector
// (usado ali só para carro/moto) — reaproveitado em Ajustes para escolher o
// modelo de cobrança e a unidade do valor adicional.
export function TicketSegmentedControl<T extends string>({ value, onChange, options }: TicketSegmentedControlProps<T>) {
  return (
    <View style={styles.wrapper}>
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.option, isActive && styles.optionActive]}
          >
            {option.icon && (
              <Ionicons name={option.icon} size={16} color={isActive ? ticketColors.accentText : ticketColors.textMuted} />
            )}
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
    gap: 8,
    backgroundColor: ticketColors.tabTrack,
    borderRadius: 14,
    padding: 4,
  },
  option: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
  },
  optionActive: {
    backgroundColor: ticketColors.accent,
  },
  label: {
    fontSize: 13,
    fontFamily: FONT_WEIGHTS.bold,
    color: ticketColors.textMuted,
  },
  labelActive: {
    color: ticketColors.accentText,
  },
});
