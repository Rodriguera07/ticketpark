import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ticketColors, FORM_MAX_WIDTH } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { APP_NAME, SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY } from "@/shared/constants/app";
import { openSupportWhatsApp } from "@/shared/utils/support";
import { fontFamily } from "@/presentation/theme/fonts";

interface ApiErrorBody {
  error?: string;
}

/**
 * Página pública de exclusão de conta/dados — precisa funcionar sem
 * instalar o app (requisito da Google Play para apps com cadastro de
 * conta), então fala direto com a API por fetch, sem passar pelo
 * AuthContext/sessão local do dispositivo (evita interferir com uma sessão
 * já logada neste navegador e com o gate de rotas do _layout.tsx).
 */
export function RequestDeletionScreen() {
  const apiBaseUrl = process.env.EXPO_PUBLIC_PAYMENT_API_URL;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function postJson<T>(path: string, body: unknown, token?: string): Promise<T> {
    if (!apiBaseUrl) {
      throw new Error("Servidor não configurado.");
    }
    const response = await fetch(`${apiBaseUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => null)) as (T & ApiErrorBody) | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Não foi possível completar a operação agora.");
    }
    return data as T;
  }

  async function handleSubmit() {
    setError(null);
    if (!email.trim() || !password) {
      setError("Preencha e-mail e senha para continuar.");
      return;
    }

    setSubmitting(true);
    try {
      const account = await postJson<{ token: string }>("/api/login", { email: email.trim(), password });
      await postJson<{ success: boolean }>("/api/account-provider", { action: "delete" }, account.token);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível excluir a conta agora.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.replace("/auth")} style={styles.backButton} hitSlop={12}>
          <Ionicons name="chevron-back" size={20} color={ticketColors.link} />
          <Text style={styles.backLabel}>Voltar</Text>
        </Pressable>

        <Text style={styles.title}>Excluir conta e dados</Text>
        <Text style={styles.subtitle}>
          Solicite a exclusão da sua conta do {APP_NAME} e de todos os dados associados, mesmo sem abrir o aplicativo.
        </Text>

        {done ? (
          <TicketFormCard>
            <View style={styles.doneRow}>
              <Ionicons name="checkmark-circle" size={22} color={ticketColors.green} />
              <Text style={styles.doneText}>Conta e dados excluídos com sucesso.</Text>
            </View>
          </TicketFormCard>
        ) : (
          <TicketFormCard>
            <Text style={styles.paragraph}>
              Entre com seu e-mail e senha para confirmar quem você é. A exclusão é imediata e não pode ser desfeita.
            </Text>

            <TicketTextField
              label="E-mail"
              icon="mail-outline"
              value={email}
              onChangeText={setEmail}
              placeholder="voce@email.com"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />
            <TicketTextField
              label="Senha"
              icon="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry
              autoCapitalize="none"
            />

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TicketButton
              label={submitting ? "Excluindo..." : "Excluir minha conta e meus dados"}
              icon="trash-outline"
              variant="danger"
              onPress={handleSubmit}
              disabled={submitting}
            />
            {submitting && <ActivityIndicator color={ticketColors.danger} />}

            <Text style={styles.caption}>
              Sua conta usa login com Google e não tem senha? Abra o app, entre com o Google e vá em Ajustes → Conta →
              Excluir conta. Se preferir, fale com o suporte abaixo que fazemos a exclusão para você.
            </Text>
          </TicketFormCard>
        )}

        <Pressable style={styles.supportLink} onPress={() => openSupportWhatsApp()}>
          <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
          <Text style={styles.supportLinkText}>Falar com o suporte pelo WhatsApp</Text>
        </Pressable>
        <Text style={styles.supportEmail}>ou envie um e-mail para {SUPPORT_EMAIL} · {SUPPORT_WHATSAPP_DISPLAY}</Text>
      </ScrollView>
    </SafeAreaView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 14,
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  backLabel: {
    fontSize: 15,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.link,
  },
  title: {
    fontSize: 26,
    fontFamily: fontFamily("extrabold"),
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: fontFamily("medium"),
    color: ticketColors.pageTitleMuted,
    marginTop: -6,
    marginBottom: 4,
  },
  paragraph: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textMuted,
  },
  caption: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: fontFamily("medium"),
    color: ticketColors.textFaint,
  },
  errorText: {
    fontSize: 13,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.danger,
  },
  doneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  doneText: {
    flex: 1,
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  supportLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 8,
  },
  supportLinkText: {
    fontSize: 14,
    fontFamily: fontFamily("bold"),
    color: ticketColors.pageTitle,
  },
  supportEmail: {
    fontSize: 12,
    fontFamily: fontFamily("medium"),
    color: ticketColors.pageTitleMuted,
    textAlign: "center",
    marginBottom: 20,
  },
});
