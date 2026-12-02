import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont } from "@/presentation/theme/fonts";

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

  const content = loading ? (
    <ActivityIndicator color={labelColor} />
  ) : (
    <View style={styles.content}>
      {icon && <Ionicons name={icon} size={18} color={labelColor} />}
      <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
    </View>
  );

  if (variant === "primary") {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        style={({ pressed }) => [isDisabled && styles.disabled, pressed && !isDisabled && styles.pressed, style]}
      >
        <LinearGradient
          colors={[ticketColors.accentGradientStart, ticketColors.accentGradientMid, ticketColors.accentGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.base}
        >
          {content}
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variant === "danger" ? styles.danger : styles.secondary,
        tintColor && variant === "secondary" ? { borderColor: tintColor } : null,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {content}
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
  secondary: {
    backgroundColor: ticketColors.inputBackground,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  danger: {
    backgroundColor: ticketColors.dangerSolid,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  label: {
    fontSize: 15,
    fontFamily: bodyFont("bold"),
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
});
