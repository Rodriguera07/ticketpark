import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { VehicleType } from "@/domain/entities/Ticket";
import { colors } from "@/presentation/theme/colors";
import { radius, spacing } from "@/presentation/theme/spacing";

interface VehicleTypeSelectorProps {
  value: VehicleType;
  onChange: (type: VehicleType) => void;
}

const OPTIONS: { type: VehicleType; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { type: "car", label: "Carro", icon: "car" },
  { type: "motorcycle", label: "Moto", icon: "motorbike" },
];

export function VehicleTypeSelector({ value, onChange }: VehicleTypeSelectorProps) {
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
              size={28}
              color={isActive ? colors.background : colors.textSecondary}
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
    gap: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    padding: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  option: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
  },
  optionActive: {
    backgroundColor: colors.primary,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  labelActive: {
    color: colors.background,
  },
});
