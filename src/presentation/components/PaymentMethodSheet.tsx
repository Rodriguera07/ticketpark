import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { PaymentMethod } from "@/domain/entities/Ticket";
import { PAYMENT_METHOD_ICON, PAYMENT_METHOD_LABEL, PAYMENT_METHOD_ORDER } from "@/shared/constants/paymentMethods";
import { formatPlate } from "@/shared/utils/formatters";
import { fontFamily } from "@/presentation/theme/fonts";

interface PaymentMethodSheetProps {
  visible: boolean;
  plate: string | null;
  onSelect: (method: PaymentMethod) => void;
  onClose: () => void;
}

/**
 * Modal de confirmação de saída — pede a forma de pagamento antes de
 * finalizar o ticket, para o histórico guardar como o veículo pagou
 * (Dinheiro/Pix/Crédito/Débito), não só o valor.
 */
export function PaymentMethodSheet({ visible, plate, onSelect, onClose }: PaymentMethodSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.panel} onPress={() => {}}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Confirmar saída</Text>
              {plate && <Text style={styles.subtitle}>{formatPlate(plate)} · Como foi pago?</Text>}
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={ticketColors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.optionsList}>
            {PAYMENT_METHOD_ORDER.map((method) => (
              <Pressable
                key={method}
                onPress={() => onSelect(method)}
                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
              >
                <View style={styles.optionIcon}>
                  <Ionicons name={PAYMENT_METHOD_ICON[method]} size={20} color={ticketColors.textPrimary} />
                </View>
                <Text style={styles.optionLabel}>{PAYMENT_METHOD_LABEL[method]}</Text>
                <Ionicons name="chevron-forward" size={18} color={ticketColors.textFaint} />
              </Pressable>
            ))}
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
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: fontFamily("medium"),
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
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
});
