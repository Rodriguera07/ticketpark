import { useState } from "react";
import { Pressable, StyleSheet, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors, radius } from "@/presentation/theme/ticketPalette";

interface NotificationBellProps {
  size: number;
  unreadCount: number;
  onPress: () => void;
  style?: ViewStyle;
  color?: string;
}

export function NotificationBell({ size, unreadCount, onPress, style, color = ticketColors.textMuted }: NotificationBellProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      style={[styles.wrapper, style, hovered && styles.wrapperHovered]}
      hitSlop={8}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
    >
      <Ionicons name="notifications-outline" size={size} color={color} />
      {unreadCount > 0 && <View style={styles.badge} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "relative",
    borderRadius: radius.sm,
  },
  wrapperHovered: {
    opacity: 0.7,
  },
  badge: {
    position: "absolute",
    top: -1,
    right: -1,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: ticketColors.danger,
    borderWidth: 1.5,
    borderColor: ticketColors.card,
  },
});
