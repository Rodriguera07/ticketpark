import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmação destrutiva com o mesmo visual das outras caixas do app
 * (fundo cream, cantos arredondados) — substitui o window.confirm/Alert.alert
 * nativo (sem estilo) usado antes para "Sair da conta", cancelar check-in etc.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancelar",
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        {/* stopPropagation via Pressable aninhado evita que um toque dentro do painel feche o modal */}
        <Pressable style={styles.panel} onPress={() => {}}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.cancelLabel}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.confirmButton,
                destructive && styles.confirmButtonDanger,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={[styles.confirmLabel, destructive && styles.confirmLabelDanger]}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  panel: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: ticketColors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 22,
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
  },
  message: {
    fontSize: 14,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    lineHeight: 20,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  cancelButton: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
  },
  cancelLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  confirmButton: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.accent,
  },
  confirmButtonDanger: {
    backgroundColor: ticketColors.dangerSolid,
  },
  confirmLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  confirmLabelDanger: {
    color: "#FFFFFF",
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
