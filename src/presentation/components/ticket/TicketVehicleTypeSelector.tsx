import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { VehicleType } from "@/domain/entities/Ticket";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";

interface TicketVehicleTypeSelectorProps {
  value: VehicleType;
  onChange: (type: VehicleType) => void;
}

const OPTIONS: { type: VehicleType; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { type: "car", label: "Carro", icon: "car" },
  { type: "motorcycle", label: "Moto", icon: "motorbike" },
];

export function TicketVehicleTypeSelector({ value, onChange }: TicketVehicleTypeSelectorProps) {
  return (
    <View style={styles.wrapper}>
      {OPTIONS.map((option) => {
        const isActive = option.type === value;
        return (
          <Pressable
            key={option.type}
            onPress={() => onChange(option.type)}
            style={[styles.option, isActive && styles.optionActive]}
          >
            <MaterialCommunityIcons
              name={option.icon}
              size={26}
              color={isActive ? ticketColors.accentText : ticketColors.textMuted}
            />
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
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 12,
    borderRadius: 10,
  },
  optionActive: {
    backgroundColor: ticketColors.accent,
  },
  label: {
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textMuted,
  },
  labelActive: {
    color: ticketColors.accentText,
  },
});
