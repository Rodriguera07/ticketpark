import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ticketColors, FORM_MAX_WIDTH } from "@/presentation/theme/ticketPalette";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { APP_NAME, SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY } from "@/shared/constants/app";
import { openSupportWhatsApp } from "@/shared/utils/support";

interface Section {
  title: string;
  paragraphs: string[];
}

const SECTIONS: Section[] = [
  {
    title: "1. Quem somos",
    paragraphs: [
      `Esta política explica como o ${APP_NAME} coleta, usa, armazena e protege as informações de quem utiliza o aplicativo para gerenciar entradas, saídas e cobranças de veículos em estacionamentos.`,
    ],
  },
  {
    title: "2. Dados que coletamos",
    paragraphs: [
      "Dados de cadastro: e-mail e senha (ou conta Google, quando você escolhe entrar dessa forma).",
      "Dados do estabelecimento: nome do estacionamento, CNPJ, tarifas cadastradas e mensagem de rodapé do comprovante.",
      "Dados operacionais: registros de entrada e saída de veículos, placas, horários e valores cobrados, gerados durante o uso do aplicativo.",
      `Dados de pagamento da assinatura: nome, CPF/CNPJ e informações necessárias para gerar cobranças via PIX ou cartão. Os dados sensíveis de cartão são processados diretamente pelo nosso parceiro de pagamentos (Mercado Pago) — o ${APP_NAME} não armazena números de cartão.`,
    ],
  },
  {
    title: "3. Como usamos os dados",
    paragraphs: [
      "Para viabilizar o funcionamento do aplicativo: autenticação, emissão de tickets, cálculo de tarifas e geração de relatórios.",
      "Para processar sua assinatura mensal e manter o acesso ao aplicativo ativo.",
      "Para dar suporte quando você entra em contato pelo WhatsApp ou outros canais.",
      "Para cumprir obrigações legais e fiscais aplicáveis.",
    ],
  },
  {
    title: "4. Compartilhamento com terceiros",
    paragraphs: [
      "Compartilhamos dados de pagamento com o Mercado Pago, nossa processadora de pagamentos, apenas para viabilizar a cobrança da assinatura.",
      "Se você optar por entrar com o Google, o Google processa a autenticação de acordo com a própria política de privacidade dele.",
      "Não vendemos nem alugamos seus dados pessoais a terceiros para fins de marketing.",
    ],
  },
  {
    title: "5. Armazenamento e segurança",
    paragraphs: [
      "Os dados são armazenados em servidores com controles de acesso e transmitidos de forma criptografada (HTTPS). Adotamos medidas técnicas razoáveis para proteger as informações contra acesso não autorizado, perda ou alteração indevida.",
    ],
  },
  {
    title: "6. Seus direitos (LGPD)",
    paragraphs: [
      "Nos termos da Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode solicitar a qualquer momento: confirmação de tratamento, acesso, correção, anonimização, portabilidade ou exclusão dos seus dados pessoais.",
      "Para exercer esses direitos, entre em contato pelo WhatsApp de suporte informado abaixo.",
    ],
  },
  {
    title: "7. Retenção de dados",
    paragraphs: [
      "Mantemos seus dados enquanto sua conta estiver ativa ou pelo tempo necessário para cumprir obrigações legais, fiscais ou contratuais. Você pode solicitar a exclusão da sua conta e dos dados associados a qualquer momento.",
    ],
  },
  {
    title: "8. Alterações nesta política",
    paragraphs: [
      "Podemos atualizar esta política periodicamente para refletir melhorias no aplicativo ou mudanças legais. A versão mais recente estará sempre disponível dentro do aplicativo.",
    ],
  },
  {
    title: "9. Fale conosco",
    paragraphs: [
      `Dúvidas sobre privacidade ou sobre o uso dos seus dados? Fale com o nosso suporte pelo WhatsApp ${SUPPORT_WHATSAPP_DISPLAY} ou pelo e-mail ${SUPPORT_EMAIL}.`,
    ],
  },
];

export function PrivacyPolicyScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={12}>
          <Ionicons name="chevron-back" size={20} color={ticketColors.link} />
          <Text style={styles.backLabel}>Voltar</Text>
        </Pressable>

        <Text style={styles.title}>Política de Privacidade</Text>
        <Text style={styles.subtitle}>
          Como o {APP_NAME} coleta, usa e protege as suas informações e as do seu estacionamento.
        </Text>

        {SECTIONS.map((section) => (
          <TicketFormCard key={section.title}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.paragraphs.map((paragraph) => (
              <Text key={paragraph} style={styles.paragraph}>
                {paragraph}
              </Text>
            ))}
          </TicketFormCard>
        ))}

        <Pressable style={styles.supportLink} onPress={() => openSupportWhatsApp()}>
          <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
          <Text style={styles.supportLinkText}>Falar com o suporte</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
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
    fontWeight: "600",
    color: ticketColors.link,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: ticketColors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "500",
    color: ticketColors.textMuted,
    marginTop: -6,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
  paragraph: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "500",
    color: ticketColors.textMuted,
  },
  supportLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    marginBottom: 20,
  },
  supportLinkText: {
    fontSize: 14,
    fontWeight: "700",
    color: ticketColors.textPrimary,
  },
});
