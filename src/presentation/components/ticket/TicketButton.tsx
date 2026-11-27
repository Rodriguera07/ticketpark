import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";

type Variant = "primary" | "secondary" | "danger";

interface TicketButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  /** Overrides icon/label/border color for a "secondary" button (e.g. brand colors for support actions). */
  tintColor?: string;
}

export function TicketButton({
  label,
  onPress,
  variant = "primary",
  icon,
  loading = false,
  disabled = false,
  style,
  tintColor,
}: TicketButtonProps) {
  const isDisabled = disabled || loading;
  const labelColor =
    tintColor ?? (variant === "primary" ? ticketColors.accentText : variant === "danger" ? "#FFFFFF" : ticketColors.textPrimary);

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variant === "primary" ? styles.primary : variant === "danger" ? styles.danger : styles.secondary,
        tintColor && variant === "secondary" ? { borderColor: tintColor } : null,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <View style={styles.content}>
          {icon && <Ionicons name={icon} size={18} color={labelColor} />}
          <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  primary: {
    backgroundColor: ticketColors.accent,
  },
  secondary: {
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  danger: {
    backgroundColor: ticketColors.danger,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  label: {
    fontSize: 15,
    fontFamily: fontFamily("bold"),
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
});
