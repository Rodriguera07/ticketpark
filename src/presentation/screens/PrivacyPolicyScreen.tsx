import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ticketColors, FORM_MAX_WIDTH } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { APP_NAME, SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY } from "@/shared/constants/app";
import { openSupportWhatsApp } from "@/shared/utils/support";
import { fontFamily } from "@/presentation/theme/fonts";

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
      "Nos termos da Lei Geral de Proteção de Dados (Lei 13.709/2018, art. 18), você pode solicitar a qualquer momento:",
      "• Confirmação da existência de tratamento e acesso aos seus dados.",
      "• Correção de dados incompletos, inexatos ou desatualizados.",
      "• Anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desacordo com a lei.",
      "• Portabilidade dos seus dados a outro fornecedor de serviço.",
      "• Exclusão completa da sua conta e dos dados pessoais tratados com base no seu consentimento.",
      "• Revogação do consentimento e informação sobre com quem compartilhamos seus dados.",
      "• Apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).",
      "Para exercer esses direitos, use a exclusão de conta descrita na seção 8 ou entre em contato pelo suporte informado abaixo.",
    ],
  },
  {
    title: "7. Retenção de dados — por quanto tempo guardamos cada informação",
    paragraphs: [
      "Dados de cadastro (e-mail, senha) e dados operacionais (tickets, reservas, notificações): mantidos enquanto sua conta estiver ativa. Apagados imediatamente quando você exclui a conta.",
      "Dados de cobrança/assinatura: nosso registro de status da assinatura é apagado junto com a conta; dados de pagamento em si (cartão, PIX) ficam sob a política de retenção do Mercado Pago, nosso processador de pagamentos, e não sob controle deste app.",
      "Logs de consentimento: guardamos quando e qual versão desta política você aceitou, como prova do consentimento (LGPD art. 8º, §2º). Esse registro também é apagado quando você exclui sua conta.",
      "Não mantemos nenhum dado pessoal seu além do prazo necessário para o funcionamento do app ou para cumprir obrigação legal específica.",
    ],
  },
  {
    title: "8. Como excluir sua conta e seus dados",
    paragraphs: [
      "Pelo aplicativo: abra Ajustes → Conta → \"Excluir minha conta e meus dados\", confirme digitando seu e-mail. A exclusão é imediata e apaga conta, tickets, reservas, assinatura e logs de consentimento.",
      "Pela web, sem precisar instalar o aplicativo: acesse a página de exclusão de conta (rota /request-deletion do site do app) e confirme com seu e-mail e senha. Se sua conta usa login com Google, a mesma página explica como excluir pelo app ou fala com o suporte por você.",
    ],
  },
  {
    title: "9. Alterações nesta política",
    paragraphs: [
      "Podemos atualizar esta política periodicamente para refletir melhorias no aplicativo ou mudanças legais. Quando a mudança for relevante, pedimos um novo aceite explícito antes de você continuar usando o app. A versão mais recente estará sempre disponível dentro do aplicativo.",
    ],
  },
  {
    title: "10. Fale conosco",
    paragraphs: [
      `Dúvidas sobre privacidade ou sobre o uso dos seus dados? Fale com o nosso suporte pelo WhatsApp ${SUPPORT_WHATSAPP_DISPLAY} ou pelo e-mail ${SUPPORT_EMAIL}.`,
    ],
  },
];

export function PrivacyPolicyScreen() {
  return (
    <PageBackground>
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
  sectionTitle: {
    fontSize: 15,
    fontFamily: fontFamily("bold"),
    color: ticketColors.textPrimary,
  },
  paragraph: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: fontFamily("medium"),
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
    fontFamily: fontFamily("bold"),
    color: ticketColors.pageTitle,
  },
});
