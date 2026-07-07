import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Linking, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { Charge, ChargeApiClient } from "@/data/services/ChargeApiClient";
import { CheckoutMethod } from "@/shared/constants/payments";

const POLL_INTERVAL_MS = 3000;
const chargeApiClient = new ChargeApiClient();

interface ChargePanelProps {
  accountId: string;
  method: CheckoutMethod;
  methodLabel: string;
  payerName: string;
  payerCpfCnpj: string;
  onApproved: (chargeId: string) => Promise<void>;
}

export function ChargePanel({ accountId, method, methodLabel, payerName, payerCpfCnpj, onApproved }: ChargePanelProps) {
  const [charge, setCharge] = useState<Charge | null>(null);
  const [creating, setCreating] = useState(true);
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCharge = useCallback(async () => {
    setCreating(true);
    setErrorMessage(null);
    try {
      const created = await chargeApiClient.createCharge({ accountId, method, payerName, payerCpfCnpj });
      setCharge(created);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível iniciar a cobrança.");
    } finally {
      setCreating(false);
    }
  }, [accountId, method, payerName, payerCpfCnpj]);

  useEffect(() => {
    startCharge();
  }, [startCharge]);

  useEffect(() => {
    if (!charge) return;

    pollRef.current = setInterval(async () => {
      try {
        const status = await chargeApiClient.checkStatus(charge.chargeId, accountId);
        if (status === "approved") {
          if (pollRef.current) clearInterval(pollRef.current);
          await onApproved(charge.chargeId);
        } else if (status === "failed") {
          if (pollRef.current) clearInterval(pollRef.current);
          setErrorMessage("Pagamento não foi aprovado. Tente novamente.");
        }
      } catch {
        // Erro pontual de rede durante o polling: mantém tentando no próximo ciclo.
      }
    }, POLL_INTERVAL_MS);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [charge, accountId, onApproved]);

  const handleCopy = async () => {
    if (!charge?.pix) return;
    await Clipboard.setStringAsync(charge.pix.payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleOpenInvoice = async () => {
    if (!charge) return;
    await Linking.openURL(charge.invoiceUrl);
  };

  if (creating) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={ticketColors.textPrimary} />
        <Text style={styles.bodyText}>Gerando cobrança...</Text>
      </View>
    );
  }

  if (errorMessage && !charge) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={28} color={ticketColors.danger} />
        <Text style={styles.bodyText}>{errorMessage}</Text>
        <TicketButton label="Tentar novamente" variant="secondary" onPress={startCharge} />
      </View>
    );
  }

  if (!charge) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      {method === "pix" && charge.pix ? (
        <>
          <Text style={styles.sectionLabel}>PIX Copia e Cola</Text>
          {charge.pix.encodedImage && (
            <Image
              source={{ uri: `data:image/png;base64,${charge.pix.encodedImage}` }}
              style={styles.qrImage}
              resizeMode="contain"
            />
          )}
          <View style={styles.codeBox}>
            <Text style={styles.codeText} numberOfLines={4}>
              {charge.pix.payload}
            </Text>
          </View>
          <TicketButton
            label={copied ? "Código copiado!" : "Copiar Código"}
            icon={copied ? "checkmark-outline" : "copy-outline"}
            variant={copied ? "secondary" : "primary"}
            onPress={handleCopy}
          />
        </>
      ) : (
        <>
          <Text style={styles.bodyText}>
            Você será redirecionado para a página segura de pagamento da Asaas para concluir via {methodLabel}.
          </Text>
          <TicketButton label={`Pagar com ${methodLabel}`} icon="open-outline" onPress={handleOpenInvoice} />
        </>
      )}

      <View style={styles.waitingRow}>
        <ActivityIndicator color={ticketColors.textPrimary} />
        <Text style={styles.bodyText}>Aguardando confirmação do pagamento...</Text>
      </View>

      {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 24,
  },
  wrapper: {
    gap: 16,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  bodyText: {
    fontSize: 14,
    fontWeight: "500",
    color: ticketColors.textPrimary,
  },
  qrImage: {
    width: "100%",
    height: 200,
    alignSelf: "center",
  },
  codeBox: {
    backgroundColor: ticketColors.cardAlt,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    padding: 14,
  },
  codeText: {
    color: ticketColors.textMuted,
    fontSize: 13,
    letterSpacing: 0.3,
  },
  waitingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 8,
  },
  errorText: {
    color: ticketColors.danger,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
});
