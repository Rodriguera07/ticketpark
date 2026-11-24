import { useState } from "react";
import { Platform, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { FONT_WEIGHTS } from "@/presentation/theme/fonts";

interface TicketTextFieldProps extends TextInputProps {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  prefix?: string;
}

export function TicketTextField({ label, icon, prefix, multiline, style, onFocus, onBlur, ...inputProps }: TicketTextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrapper, multiline && styles.inputWrapperMultiline, focused && styles.inputWrapperFocused]}>
        {icon && <Ionicons name={icon} size={18} color={focused ? ticketColors.accent : ticketColors.textFaint} />}
        {prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          placeholderTextColor={ticketColors.textFaint}
          multiline={multiline}
          style={[styles.input, multiline && styles.inputMultiline, style]}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...inputProps}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontFamily: FONT_WEIGHTS.bold,
    color: ticketColors.textPrimary,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    paddingHorizontal: 14,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ticketColors.inputBorder,
  },
  inputWrapperFocused: {
    backgroundColor: ticketColors.card,
    borderColor: ticketColors.accent,
  },
  inputWrapperMultiline: {
    height: undefined,
    minHeight: 90,
    alignItems: "flex-start",
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    color: ticketColors.textPrimary,
    fontSize: 15,
    fontFamily: FONT_WEIGHTS.medium,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null),
  },
  inputMultiline: {
    textAlignVertical: "top",
  },
  prefix: {
    color: ticketColors.textMuted,
    fontSize: 15,
    fontFamily: FONT_WEIGHTS.semibold,
  },
});
