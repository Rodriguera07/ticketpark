import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";

interface UnsavedChangesBarProps {
  changeCount: number;
  saving: boolean;
  onDiscard: () => void;
  onSave: () => void;
}

export function UnsavedChangesBar({ changeCount, saving, onDiscard, onSave }: UnsavedChangesBarProps) {
  return (
    <View style={styles.bar}>
      <View style={styles.textGroup}>
        <Text style={styles.title}>Alterações não salvas</Text>
        <Text style={styles.subtitle}>
          {changeCount} ajuste{changeCount === 1 ? "" : "s"} alterado{changeCount === 1 ? "" : "s"}
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable onPress={onDiscard} disabled={saving} style={styles.discardButton}>
          <Text style={styles.discardLabel}>Descartar</Text>
        </Pressable>
        <Pressable onPress={onSave} disabled={saving} style={styles.saveButton}>
          {saving ? <ActivityIndicator color={ticketColors.accentText} /> : <Text style={styles.saveLabel}>Salvar</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: ticketColors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    paddingHorizontal: 18,
    paddingVertical: 14,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
    elevation: 12,
  },
  textGroup: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 13.5,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  subtitle: {
    fontSize: 11.5,
    fontFamily: bodyFont("regular"),
    color: ticketColors.textMuted,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  discardButton: {
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  discardLabel: {
    fontSize: 13.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textPrimary,
  },
  saveButton: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.accent,
  },
  saveLabel: {
    fontSize: 13.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
});
