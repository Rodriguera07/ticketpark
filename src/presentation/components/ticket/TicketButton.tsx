import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { gradients, ink, ticketColors } from "@/presentation/theme/ticketPalette";
import { FONT_WEIGHTS } from "@/presentation/theme/fonts";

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
    tintColor ?? (variant === "primary" ? ink : variant === "danger" ? "#FFFFFF" : ticketColors.textPrimary);

  const content = loading ? (
    <ActivityIndicator color={labelColor} />
  ) : (
    <View style={styles.content}>
      {icon && <Ionicons name={icon} size={18} color={labelColor} />}
      <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={(state) => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return [
          styles.base,
          variant === "primary" ? styles.primary : variant === "danger" ? styles.danger : styles.secondary,
          tintColor && variant === "secondary" ? { borderColor: tintColor } : null,
          hovered && !isDisabled && styles.hovered,
          isDisabled && styles.disabled,
          state.pressed && !isDisabled && styles.pressed,
          style,
        ];
      }}
    >
      {variant === "primary" && (
        <LinearGradient
          colors={gradients.signal}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  primary: {
    overflow: "hidden",
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 5,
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
    fontFamily: FONT_WEIGHTS.bold,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
  hovered: {
    transform: [{ translateY: -2 }],
  },
  disabled: {
    opacity: 0.5,
  },
});
