import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/presentation/theme/colors";
import { radius, spacing } from "@/presentation/theme/spacing";
import { typography } from "@/presentation/theme/typography";

interface AppTextFieldProps extends TextInputProps {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  prefix?: string;
}

export function AppTextField({ label, icon, prefix, multiline, style, ...inputProps }: AppTextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={typography.subtitle}>{label}</Text>
      <View style={[styles.inputWrapper, multiline && styles.inputWrapperMultiline]}>
        {icon && <Ionicons name={icon} size={20} color={colors.textSecondary} />}
        {prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          placeholderTextColor={colors.textDisabled}
          multiline={multiline}
          style={[styles.input, multiline && styles.inputMultiline, style]}
          {...inputProps}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inputWrapperMultiline: {
    height: undefined,
    minHeight: 90,
    alignItems: "flex-start",
    paddingVertical: spacing.sm,
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 16,
  },
  inputMultiline: {
    textAlignVertical: "top",
  },
  prefix: {
    color: colors.textSecondary,
    fontSize: 16,
    fontWeight: "600",
  },
});
