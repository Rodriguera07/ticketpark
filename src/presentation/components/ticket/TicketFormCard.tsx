import { PropsWithChildren } from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import { ticketColors } from "@/presentation/theme/ticketPalette";

interface TicketFormCardProps extends PropsWithChildren {
  style?: ViewStyle;
}

export function TicketFormCard({ children, style }: TicketFormCardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ticketColors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 20,
    gap: 16,
  },
});
