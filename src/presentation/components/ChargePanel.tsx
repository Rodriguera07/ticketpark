import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { Charge, ChargeApiClient } from "@/data/services/ChargeApiClient";
import { CardTokenClient } from "@/data/services/CardTokenClient";
import { CardType, cardBrandLabel, cardPaymentMethodId, detectCardBrand, supportsDebit } from "@/shared/utils/cardBrand";
import { maskCardExpiry, maskCardNumber } from "@/shared/utils/formatters";
import { CheckoutMethod } from "@/shared/constants/payments";
import { PlanId } from "@/domain/entities/Subscription";
import { fontFamily } from "@/presentation/theme/fonts";

const POLL_INTERVAL_MS = 3000;
const chargeApiClient = new ChargeApiClient();
const cardTokenClient = new CardTokenClient();

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

interface ChargePanelProps {
  accountId: string;
  planId: PlanId;
  method: CheckoutMethod;
  methodLabel: string;
  payerName: string;
  payerCpfCnpj: string;
  payerEmail: string;
  onApproved: (chargeId: string) => Promise<void>;
}

export function ChargePanel({
  accountId,
  planId,
  method,
  methodLabel,
  payerName,
  payerCpfCnpj,
  payerEmail,
  onApproved,
}: ChargePanelProps) {
  const [charge, setCharge] = useState<Charge | null>(null);
  const [creating, setCreating] = useState(method === "pix");
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardType, setCardType] = useState<CardType>("credit");
  const [pixSecondsLeft, setPixSecondsLeft] = useState<number | null>(null);
  const [pixExpired, setPixExpired] = useState(false);
  // Erro na ETAPA DE ATIVAÇÃO (onApproved), não no pagamento em si — o Mercado
  // Pago já confirmou o pagamento nesse ponto. Guardado separado de
  // `errorMessage` porque exige uma UI diferente (botão "tentar novamente" que
  // reexecuta só a ativação, sem recriar a cobrança) e porque, sem isso, uma
  // falha pontual aqui (ex: rede) deixava a tela girando em "Aguardando
  // confirmação" pra sempre — o polling já tinha sido encerrado.
  const [activationError, setActivationError] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Trava o disparo automático a UMA vez por instância do painel (CheckoutScreen
  // remonta o componente via `key` quando planId/method mudam, então isso nunca
  // precisa resetar manualmente). Sem essa trava, editar nome/CPF/e-mail depois do
  // QR já gerado recriava `startPixCharge` (useCallback depende desses campos) e o
  // efeito abaixo, que reage a essa identidade, disparava uma cobrança PIX NOVA a
  // cada tecla digitada — substituindo silenciosamente o código que o cliente
  // podia já estar vendo/copiando na tela.
  const pixStartedRef = useRef(false);

  const cardNumberDigits = cardNumber.replace(/\D/g, "");
  const cardBrand = useMemo(() => detectCardBrand(cardNumberDigits), [cardNumberDigits]);
  const debitAvailable = supportsDebit(cardBrand);
  const [expiryMonthStr, expiryYearStr] = cardExpiry.split("/");
  const expiryMonth = Number(expiryMonthStr);
  const cvvLength = cardBrand === "amex" ? 4 : 3;

  useEffect(() => {
    if (cardType === "debit" && !debitAvailable) setCardType("credit");
  }, [cardType, debitAvailable]);

  const cardDataValid =
    cardNumberDigits.length >= 13 &&
    cardBrand !== "unknown" &&
    expiryMonth >= 1 &&
    expiryMonth <= 12 &&
    (expiryYearStr?.length ?? 0) === 2 &&
    cardCvv.length === cvvLength;

  const startPixCharge = useCallback(async () => {
    setCreating(true);
    setErrorMessage(null);
    setPixExpired(false);
    try {
      const created = await chargeApiClient.createCharge({
        accountId,
        planId,
        method: "pix",
        payerName,
        payerCpfCnpj,
        payerEmail,
      });
      setCharge(created);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível iniciar a cobrança.");
    } finally {
      setCreating(false);
    }
  }, [accountId, planId, payerName, payerCpfCnpj, payerEmail]);

  useEffect(() => {
    if (method === "pix" && !pixStartedRef.current) {
      pixStartedRef.current = true;
      startPixCharge();
    }
  }, [method, startPixCharge]);

  const handlePayWithCard = async () => {
    setCreating(true);
    setErrorMessage(null);
    try {
      const token = await cardTokenClient.tokenize({
        cardNumber: cardNumberDigits,
        expirationMonth: expiryMonth,
        expirationYear: 2000 + Number(expiryYearStr),
        securityCode: cardCvv,
        cardholderName: payerName,
        cardholderCpfCnpj: payerCpfCnpj.replace(/\D/g, ""),
      });
      const created = await chargeApiClient.createCharge({
        accountId,
        planId,
        method: "card",
        payerName,
        payerCpfCnpj,
        payerEmail,
        card: { token, paymentMethodId: cardPaymentMethodId(cardBrand, cardType), installments: 1 },
      });
      setCharge(created);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível processar o cartão.");
    } finally {
      setCreating(false);
    }
  };

  const confirmApproval = useCallback(
    async (chargeId: string) => {
      setActivationError(null);
      setActivating(true);
      try {
        await onApproved(chargeId);
      } catch (error) {
        // O pagamento já foi aprovado pelo Mercado Pago — isso é uma falha em
        // concluir a ativação local (ex: rede), não uma recusa. O polling já
        // foi encerrado nesse ponto, então sem um jeito de tentar de novo a
        // tela ficaria girando em "Aguardando confirmação" pra sempre mesmo
        // com o dinheiro já tendo saído do cliente.
        setActivationError(
          error instanceof Error
            ? error.message
            : "Pagamento aprovado, mas não foi possível concluir a ativação. Tente novamente."
        );
      } finally {
        setActivating(false);
      }
    },
    [onApproved]
  );

  useEffect(() => {
    if (!charge || pixExpired) return;

    pollRef.current = setInterval(async () => {
      try {
        const status = await chargeApiClient.checkStatus(charge.chargeId, accountId);
        if (status === "approved") {
          if (pollRef.current) clearInterval(pollRef.current);
          confirmApproval(charge.chargeId);
        } else if (status === "failed") {
          if (pollRef.current) clearInterval(pollRef.current);
          setErrorMessage("Pagamento não foi aprovado. Tente novamente.");
          setCharge(null);
        }
      } catch {
        // Erro pontual de rede durante o polling: mantém tentando no próximo ciclo.
      }
    }, POLL_INTERVAL_MS);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [charge, accountId, confirmApproval, pixExpired]);

  useEffect(() => {
    if (method !== "pix" || !charge?.pix?.expirationDate) {
      setPixSecondsLeft(null);
      return;
    }
    const expiresAt = new Date(charge.pix.expirationDate).getTime();
    if (Number.isNaN(expiresAt)) {
      setPixSecondsLeft(null);
      return;
    }

    const tick = () => {
      const remaining = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setPixSecondsLeft(remaining);
      if (remaining === 0) setPixExpired(true);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [charge, method]);

  const handleCopy = async () => {
    if (!charge?.pix) return;
    await Clipboard.setStringAsync(charge.pix.payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (charge && method === "pix" && pixExpired) {
    return (
      <View style={styles.centered}>
        <Ionicons name="time-outline" size={28} color={ticketColors.danger} />
        <Text style={styles.bodyText}>O código PIX expirou.</Text>
        <TicketButton
          label="Gerar novo código"
          variant="secondary"
          onPress={() => {
            setCharge(null);
            startPixCharge();
          }}
        />
      </View>
    );
  }

  if (charge) {
    return (
      <View style={styles.wrapper}>
        {method === "pix" && charge.pix ? (
          <>
            <Text style={styles.sectionLabel}>PIX Copia e Cola</Text>
            {pixSecondsLeft !== null && (
              <Text style={styles.countdownText}>Expira em {formatCountdown(pixSecondsLeft)}</Text>
            )}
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
          <Text style={styles.bodyText}>Processando o pagamento com seu cartão...</Text>
        )}

        {activationError ? (
          <>
            <Text style={styles.errorText}>
              Pagamento aprovado! {activationError}
            </Text>
            <TicketButton
              label={activating ? "Tentando novamente..." : "Tentar novamente"}
              variant="secondary"
              loading={activating}
              onPress={() => confirmApproval(charge.chargeId)}
            />
          </>
        ) : (
          <View style={styles.waitingRow}>
            <ActivityIndicator color={ticketColors.textPrimary} />
            <Text style={styles.bodyText}>Aguardando confirmação do pagamento...</Text>
          </View>
        )}

        {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}
      </View>
    );
  }

  if (method === "pix") {
    if (creating) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator color={ticketColors.textPrimary} />
          <Text style={styles.bodyText}>Gerando cobrança...</Text>
        </View>
      );
    }

    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={28} color={ticketColors.danger} />
        <Text style={styles.bodyText}>{errorMessage}</Text>
        <TicketButton label="Tentar novamente" variant="secondary" onPress={startPixCharge} />
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.sectionLabel}>Dados do Cartão</Text>
      <TicketTextField
        label="Número do cartão"
        placeholder="0000 0000 0000 0000"
        value={cardNumber}
        onChangeText={(text) => setCardNumber(maskCardNumber(text))}
        keyboardType="number-pad"
      />
      {cardBrand !== "unknown" && <Text style={styles.bodyText}>{cardBrandLabel(cardBrand)}</Text>}

      <View style={styles.cardTypeRow}>
        <Pressable
          style={[styles.cardTypeChip, cardType === "credit" && styles.cardTypeChipActive]}
          onPress={() => setCardType("credit")}
        >
          <Text style={[styles.cardTypeLabel, cardType === "credit" && styles.cardTypeLabelActive]}>Crédito</Text>
        </Pressable>
        <Pressable
          style={[
            styles.cardTypeChip,
            cardType === "debit" && styles.cardTypeChipActive,
            !debitAvailable && styles.cardTypeChipDisabled,
          ]}
          onPress={() => debitAvailable && setCardType("debit")}
          disabled={!debitAvailable}
        >
          <Text style={[styles.cardTypeLabel, cardType === "debit" && styles.cardTypeLabelActive]}>Débito</Text>
        </Pressable>
      </View>
      {!debitAvailable && cardBrand !== "unknown" && (
        <Text style={styles.hintText}>Débito indisponível para esta bandeira — a cobrança será no crédito.</Text>
      )}

      <View style={styles.cardRow}>
        <TicketTextField
          label="Validade"
          placeholder="MM/AA"
          value={cardExpiry}
          onChangeText={(text) => setCardExpiry(maskCardExpiry(text))}
          keyboardType="number-pad"
          style={styles.cardRowField}
        />
        <TicketTextField
          label="CVV"
          placeholder="123"
          value={cardCvv}
          onChangeText={(text) => setCardCvv(text.replace(/\D/g, "").slice(0, cvvLength))}
          keyboardType="number-pad"
          secureTextEntry
          style={styles.cardRowField}
        />
      </View>

      <TicketButton
        label={creating ? "Processando..." : `Pagar com ${methodLabel} de ${cardType === "credit" ? "Crédito" : "Débito"}`}
        onPress={handlePayWithCard}
        disabled={!cardDataValid}
        loading={creating}
      />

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
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  bodyText: {
    fontSize: 14,
    fontFamily: fontFamily("medium"),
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
  countdownText: {
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textMuted,
    textAlign: "center",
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
    fontFamily: fontFamily("semibold"),
    textAlign: "center",
  },
  cardRow: {
    flexDirection: "row",
    gap: 12,
  },
  cardRowField: {
    flex: 1,
  },
  cardTypeRow: {
    flexDirection: "row",
    gap: 10,
  },
  cardTypeChip: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: ticketColors.cardAlt,
  },
  cardTypeChipActive: {
    backgroundColor: ticketColors.accent,
  },
  cardTypeChipDisabled: {
    opacity: 0.4,
  },
  cardTypeLabel: {
    fontSize: 13,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textMuted,
  },
  cardTypeLabelActive: {
    color: ticketColors.accentText,
  },
  hintText: {
    fontSize: 12,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
  },
});
