import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";

interface DeleteAccountDialogProps {
  visible: boolean;
  accountEmail: string | null | undefined;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

/**
 * Confirmação reforçada pra uma ação irreversível: além do modal padrão
 * (ver ConfirmDialog), exige digitar o e-mail da própria conta para habilitar
 * o botão — não pede senha porque contas Google não têm uma local.
 */
export function DeleteAccountDialog({ visible, accountEmail, onConfirm, onCancel }: DeleteAccountDialogProps) {
  const [typedEmail, setTypedEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedTyped = typedEmail.trim().toLowerCase();
  const normalizedAccount = (accountEmail ?? "").trim().toLowerCase();
  const canConfirm = normalizedTyped.length > 0 && normalizedTyped === normalizedAccount;

  function handleClose() {
    if (submitting) return;
    setTypedEmail("");
    setError(null);
    onCancel();
  }

  async function handleConfirm() {
    if (!canConfirm) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
      setTypedEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível excluir a conta agora.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable style={styles.panel} onPress={() => {}}>
          <Text style={styles.title}>Excluir minha conta e meus dados</Text>
          <Text style={styles.message}>
            Isso apaga permanentemente sua conta, tickets, reservas e assinatura. Comprovantes já impressos não são
            afetados. Não é possível desfazer esta ação.
          </Text>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Digite {accountEmail ?? "seu e-mail"} para confirmar</Text>
            <TextInput
              value={typedEmail}
              onChangeText={setTypedEmail}
              placeholder={accountEmail ?? "voce@email.com"}
              placeholderTextColor={ticketColors.textFaint}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={styles.input}
            />
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.actions}>
            <Pressable onPress={handleClose} style={({ pressed }) => [styles.cancelButton, pressed && styles.buttonPressed]}>
              <Text style={styles.cancelLabel}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              disabled={!canConfirm || submitting}
              style={({ pressed }) => [
                styles.confirmButton,
                (!canConfirm || submitting) && styles.confirmButtonDisabled,
                pressed && canConfirm && !submitting && styles.buttonPressed,
              ]}
            >
              {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.confirmLabel}>Excluir conta</Text>}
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
    borderRadius: 20,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    padding: 22,
    gap: 14,
  },
  title: {
    fontSize: 18,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
  },
  message: {
    fontSize: 13.5,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    lineHeight: 20,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.inputBackground,
    paddingHorizontal: 14,
    fontSize: 14,
    color: ticketColors.textPrimary,
  },
  errorText: {
    fontSize: 13,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.danger,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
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
    backgroundColor: ticketColors.dangerSolid,
  },
  confirmButtonDisabled: {
    opacity: 0.4,
  },
  confirmLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: "#FFFFFF",
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
