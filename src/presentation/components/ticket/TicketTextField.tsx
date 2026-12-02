import { forwardRef } from "react";
import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont, monoFont } from "@/presentation/theme/fonts";

interface TicketTextFieldProps extends TextInputProps {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  prefix?: string;
}

// forwardRef pra permitir chamadas imperativas (.focus()) de fora — usado em
// telas de entrada rápida (ex: Entrada) pra encadear o avanço entre campos
// via teclado sem precisar tocar na tela.
export const TicketTextField = forwardRef<TextInput, TicketTextFieldProps>(function TicketTextField(
  { label, icon, prefix, multiline, style, ...inputProps },
  ref
) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrapper, multiline && styles.inputWrapperMultiline]}>
        {icon && <Ionicons name={icon} size={18} color={ticketColors.textMuted} />}
        {prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          ref={ref}
          placeholderTextColor={ticketColors.textFaint}
          multiline={multiline}
          style={[styles.input, multiline && styles.inputMultiline, style]}
          {...inputProps}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: ticketColors.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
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
  },
  inputMultiline: {
    textAlignVertical: "top",
  },
  prefix: {
    color: ticketColors.textMuted,
    fontSize: 15,
    fontFamily: monoFont("medium"),
  },
});
