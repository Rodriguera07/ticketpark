import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";

interface CheckboxProps {
  checked: boolean;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
}

export function Checkbox({ checked, onPress, disabled, accessibilityLabel }: CheckboxProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={styles.checkboxHit}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={accessibilityLabel}
      role="checkbox"
      aria-checked={checked}
    >
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        {checked && <Ionicons name="checkmark" size={12} color={ticketColors.accentText} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  checkboxHit: {
    alignSelf: "flex-start",
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
});
