import { Pressable, StyleSheet, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";

interface NotificationBellProps {
  size: number;
  unreadCount: number;
  onPress: () => void;
  style?: ViewStyle;
  color?: string;
}

export function NotificationBell({ size, unreadCount, onPress, style, color = ticketColors.textMuted }: NotificationBellProps) {
  return (
    <Pressable style={[styles.wrapper, style]} hitSlop={8} onPress={onPress}>
      <Ionicons name="notifications-outline" size={size} color={color} />
      {unreadCount > 0 && <View style={styles.badge} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "relative",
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
