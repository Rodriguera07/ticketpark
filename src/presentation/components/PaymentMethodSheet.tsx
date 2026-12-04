import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { PaymentMethod } from "@/domain/entities/Ticket";
import { PAYMENT_METHOD_ICON, PAYMENT_METHOD_LABEL, PAYMENT_METHOD_ORDER } from "@/shared/constants/paymentMethods";
import { formatPlate } from "@/shared/utils/formatters";
import { bodyFont, titleFont } from "@/presentation/theme/fonts";

interface PaymentMethodSheetProps {
  visible: boolean;
  plate: string | null;
  onSelect: (method: PaymentMethod, useCieloTerminal: boolean) => void;
  onSkip: () => void;
  onClose: () => void;
}

/**
 * Modal de confirmação de saída — a forma de pagamento aqui é só informativa
 * (cobrança em dinheiro/Pix/cartão acontece fora do app, numa maquininha
 * separada), por isso dá pra pular sem escolher nada. A chave "maquininha
 * Cielo Smart" só liga a cobrança eletrônica de verdade via
 * CieloSmartPaymentService — uso raro, de emergência, quando não há outra
 * maquininha à mão.
 */
export function PaymentMethodSheet({ visible, plate, onSelect, onSkip, onClose }: PaymentMethodSheetProps) {
  const [useCieloTerminal, setUseCieloTerminal] = useState(false);
  // Sem isso, dois toques rápidos em botões diferentes (ou no mesmo) antes do
  // pai fechar o modal disparavam `onSelect`/`onSkip` duas vezes — finalizar
  // o mesmo ticket duas vezes podia cobrar a maquininha Cielo em dobro.
  const [hasSubmitted, setHasSubmitted] = useState(false);

  useEffect(() => {
    // Sem resetar useCieloTerminal também, o switch "cobrar na maquininha"
    // ficava ligado de um veículo pro próximo se o modal fosse reaberto sem
    // desmontar (plate muda, visible permanece true→true ou fecha/abre
    // rápido) — risco de cobrar o cartão errado sem o operador notar que o
    // switch já estava ligado.
    if (visible) {
      setHasSubmitted(false);
      setUseCieloTerminal(false);
    }
  }, [visible]);

  function handleSelect(method: PaymentMethod) {
    if (hasSubmitted) return;
    setHasSubmitted(true);
    onSelect(method, useCieloTerminal);
  }

  function handleSkip() {
    if (hasSubmitted) return;
    setHasSubmitted(true);
    onSkip();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.panel} onPress={() => {}}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Confirmar saída</Text>
              {plate && <Text style={styles.subtitle}>{formatPlate(plate)} · Como foi pago? (opcional)</Text>}
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={ticketColors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.optionsList}>
            {PAYMENT_METHOD_ORDER.map((method) => (
              <Pressable
                key={method}
                onPress={() => handleSelect(method)}
                disabled={hasSubmitted}
                style={({ pressed }) => [styles.option, pressed && styles.optionPressed, hasSubmitted && styles.optionDisabled]}
              >
                <View style={styles.optionIcon}>
                  <Ionicons name={PAYMENT_METHOD_ICON[method]} size={20} color={ticketColors.textPrimary} />
                </View>
                <Text style={styles.optionLabel}>{PAYMENT_METHOD_LABEL[method]}</Text>
                <Ionicons name="chevron-forward" size={18} color={ticketColors.textFaint} />
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={handleSkip}
            disabled={hasSubmitted}
            style={({ pressed }) => [styles.skipButton, pressed && styles.optionPressed, hasSubmitted && styles.optionDisabled]}
          >
            <Text style={styles.skipLabel}>Confirmar saída sem informar</Text>
          </Pressable>

          <View style={styles.cieloRow}>
            <View style={styles.cieloTextGroup}>
              <Text style={styles.cieloLabel}>Cobrar na maquininha Cielo Smart</Text>
              <Text style={styles.cieloHint}>Só pra emergência — Pix/Crédito/Débito normalmente são cobrados em outra maquininha.</Text>
            </View>
            <Switch value={useCieloTerminal} onValueChange={setUseCieloTerminal} />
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
    padding: 20,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 18,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    marginTop: 2,
  },
  optionsList: {
    gap: 10,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.inputBackground,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionPressed: {
    backgroundColor: ticketColors.cardAlt,
  },
  optionDisabled: {
    opacity: 0.5,
  },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.cardAlt,
  },
  optionLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  skipButton: {
    alignItems: "center",
    borderRadius: 14,
    paddingVertical: 12,
  },
  skipLabel: {
    fontSize: 14,
    fontFamily: bodyFont("bold"),
    color: ticketColors.link,
  },
  cieloRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: ticketColors.inputBorder,
    paddingTop: 14,
  },
  cieloTextGroup: {
    flex: 1,
    gap: 2,
  },
  cieloLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  cieloHint: {
    fontSize: 11,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
});
