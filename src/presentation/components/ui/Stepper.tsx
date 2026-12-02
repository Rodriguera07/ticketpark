import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { monoFont } from "@/presentation/theme/fonts";

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  accessibilityLabel: string;
}

// Controle −/valor/+ (ex: quantidade de períodos/horas extras no simulador
// de Ajustes). Clamping em min/max fica aqui, não no chamador.
export function Stepper({ value, onChange, min = 0, max = 999, step = 1, suffix, accessibilityLabel }: StepperProps) {
  const canDecrease = value > min;
  const canIncrease = value < max;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => canDecrease && onChange(Math.max(min, value - step))}
        disabled={!canDecrease}
        style={({ pressed }) => [styles.button, pressed && canDecrease && styles.buttonPressed, !canDecrease && styles.buttonDisabled]}
        accessibilityLabel={`Diminuir ${accessibilityLabel}`}
        hitSlop={8}
      >
        <Ionicons name="remove" size={18} color={canDecrease ? ticketColors.textPrimary : ticketColors.textFaint} />
      </Pressable>
      <Text style={styles.value}>
        {value}
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </Text>
      <Pressable
        onPress={() => canIncrease && onChange(Math.min(max, value + step))}
        disabled={!canIncrease}
        style={({ pressed }) => [styles.button, pressed && canIncrease && styles.buttonPressed, !canIncrease && styles.buttonDisabled]}
        accessibilityLabel={`Aumentar ${accessibilityLabel}`}
        hitSlop={8}
      >
        <Ionicons name="add" size={18} color={canIncrease ? ticketColors.textPrimary : ticketColors.textFaint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 6,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.cardAlt,
  },
  buttonPressed: {
    opacity: 0.75,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  value: {
    fontSize: 16,
    fontFamily: monoFont("semibold"),
    color: ticketColors.textPrimary,
  },
  suffix: {
    fontSize: 13,
    fontFamily: monoFont("regular"),
    color: ticketColors.textMuted,
  },
});
