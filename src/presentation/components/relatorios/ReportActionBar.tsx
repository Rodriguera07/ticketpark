import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont } from "@/presentation/theme/fonts";

interface ReportActionBarProps {
  onPrint: () => void;
  onExportPdf: () => void;
  printing: boolean;
  exporting: boolean;
  disabled?: boolean;
}

export function ReportActionBar({ onPrint, onExportPdf, printing, exporting, disabled }: ReportActionBarProps) {
  const isDisabled = disabled || printing || exporting;

  return (
    <View style={styles.bar}>
      <Pressable onPress={onExportPdf} disabled={isDisabled} style={styles.ghostButton}>
        {exporting ? (
          <ActivityIndicator color={ticketColors.textPrimary} />
        ) : (
          <>
            <Ionicons name="download-outline" size={17} color={ticketColors.textPrimary} />
            <Text style={styles.ghostLabel}>PDF</Text>
          </>
        )}
      </Pressable>
      <Pressable onPress={onPrint} disabled={isDisabled} style={styles.primaryButton}>
        {printing ? (
          <ActivityIndicator color={ticketColors.accentText} />
        ) : (
          <>
            <Ionicons name="print-outline" size={17} color={ticketColors.accentText} />
            <Text style={styles.primaryLabel}>Imprimir</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: ticketColors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
    elevation: 12,
  },
  ghostButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  ghostLabel: {
    fontSize: 14,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textPrimary,
  },
  primaryButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 12,
    backgroundColor: ticketColors.accent,
  },
  primaryLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
});
