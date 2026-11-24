import { Switch, StyleSheet, Text, View } from "react-native";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { FONT_WEIGHTS } from "@/presentation/theme/fonts";

interface TicketSwitchRowProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  bordered?: boolean;
}

export function TicketSwitchRow({ label, description, value, onValueChange, bordered = true }: TicketSwitchRowProps) {
  return (
    <View style={[styles.row, bordered && styles.rowBordered]}>
      <View style={styles.textGroup}>
        <Text style={styles.label}>{label}</Text>
        {description && <Text style={styles.description}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: ticketColors.inputBorder, true: ticketColors.accent }}
        thumbColor="#FFFFFF"
        {...({ activeThumbColor: "#FFFFFF" } as object)}
        ios_backgroundColor={ticketColors.inputBorder}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
  },
  rowBordered: {
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderBottomColor: ticketColors.inputBorder,
  },
  textGroup: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: 14,
    fontFamily: FONT_WEIGHTS.semibold,
    color: ticketColors.textPrimary,
  },
  description: {
    fontSize: 12,
    fontFamily: FONT_WEIGHTS.regular,
    color: ticketColors.textMuted,
  },
});
