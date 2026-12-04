import { showAlert } from "@/shared/utils/alert";
import { useEffect, useMemo, useRef, useState } from "react";
import Constants from "expo-constants";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MONTHLY_PLAN_PRICE } from "@/domain/entities/Subscription";
import { AdditionalChargeUnit, BillingMode, ParkingConfig } from "@/domain/entities/ParkingConfig";
import { LinearGradient } from "expo-linear-gradient";
import { FORM_MAX_WIDTH, WIDE_CONTENT_MAX_WIDTH, ticketColors, cardShadow, radius } from "@/presentation/theme/ticketPalette";
import { PageBackground } from "@/presentation/components/PageBackground";
import { bodyFont, monoFont, titleFont } from "@/presentation/theme/fonts";
import { TicketButton } from "@/presentation/components/ticket/TicketButton";
import { TicketFormCard } from "@/presentation/components/ticket/TicketFormCard";
import { TicketTextField } from "@/presentation/components/ticket/TicketTextField";
import { TicketSegmentedControl } from "@/presentation/components/ticket/TicketSegmentedControl";
import { TicketSwitchRow } from "@/presentation/components/ticket/TicketSwitchRow";
import { PermanenceSimulatorCard } from "@/presentation/components/dashboard/PermanenceSimulatorCard";
import { UnsavedChangesBar } from "@/presentation/components/ajustes/UnsavedChangesBar";
import { DeleteAccountDialog } from "@/presentation/components/ajustes/DeleteAccountDialog";
import { ComprovantePreviewCard } from "@/presentation/components/ajustes/ComprovantePreviewCard";
import { Toast } from "@/presentation/components/Toast";
import { ConfirmDialog } from "@/presentation/components/ConfirmDialog";
import { useTrial } from "@/presentation/contexts/TrialContext";
import { useParkingConfig } from "@/presentation/contexts/ParkingConfigContext";
import { useAuth } from "@/presentation/contexts/AuthContext";
import { useResponsiveLayout } from "@/presentation/contexts/ResponsiveLayoutContext";
import { APP_NAME, CURRENCY_FORMATTER, SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY } from "@/shared/constants/app";
import { formatCurrencyInput, formatDurationBadge, maskCnpj, parseCurrencyInput, sanitizeCurrencyInput } from "@/shared/utils/formatters";
import { openSupportEmail, openSupportWhatsApp } from "@/shared/utils/support";

type AjustesTab = "tarifa" | "comprovante" | "conta";

const TABS: { key: AjustesTab; label: string }[] = [
  { key: "tarifa", label: "Tarifa" },
  { key: "comprovante", label: "Comprovante" },
  { key: "conta", label: "Conta" },
];

const CONFIG_FIELDS: (keyof ParkingConfig)[] = [
  "name",
  "cnpj",
  "address",
  "billingMode",
  "carRate",
  "motorcycleRate",
  "carPeriodRate",
  "motorcyclePeriodRate",
  "periodDurationMinutes",
  "toleranceMinutes",
  "carAdditionalRate",
  "motorcycleAdditionalRate",
  "additionalChargeUnit",
  "footerMessage",
  "showCnpjOnReceipt",
  "showAddressOnReceipt",
  "showBreakdownOnReceipt",
  "totalSpots",
  "monthlyRevenueGoal",
];

const PERIOD_PRESETS: { label: string; minutes: number }[] = [
  { label: "Turno 8h", minutes: 480 },
  { label: "Turno 12h", minutes: 720 },
  { label: "Diária 24h", minutes: 1440 },
];

function sanitizeMinutesInput(text: string): string {
  return text.replace(/\D/g, "").slice(0, 5);
}

function initialFromEmail(email?: string | null): string {
  return (email?.trim()?.[0] ?? "?").toUpperCase();
}

export function AjustesScreen() {
  const { trialStatus, daysRemaining } = useTrial();
  const { config, saving, updateConfig } = useParkingConfig();
  const { user, logout, deleteAccount } = useAuth();
  const { isWideWeb } = useResponsiveLayout();

  const [activeTab, setActiveTab] = useState<AjustesTab>("tarifa");
  const [toastVisible, setToastVisible] = useState(false);
  const [logoutConfirmVisible, setLogoutConfirmVisible] = useState(false);
  const [deleteAccountVisible, setDeleteAccountVisible] = useState(false);

  const [name, setName] = useState(config.name);
  const [cnpj, setCnpj] = useState(config.cnpj);
  const [address, setAddress] = useState(config.address);
  const [billingMode, setBillingMode] = useState<BillingMode>(config.billingMode);
  const [carRate, setCarRate] = useState(formatCurrencyInput(config.carRate));
  const [motorcycleRate, setMotorcycleRate] = useState(formatCurrencyInput(config.motorcycleRate));
  const [carPeriodRate, setCarPeriodRate] = useState(formatCurrencyInput(config.carPeriodRate));
  const [motorcyclePeriodRate, setMotorcyclePeriodRate] = useState(formatCurrencyInput(config.motorcyclePeriodRate));
  const [periodDurationMinutes, setPeriodDurationMinutes] = useState(String(config.periodDurationMinutes));
  const [toleranceMinutes, setToleranceMinutes] = useState(String(config.toleranceMinutes));
  const [carAdditionalRate, setCarAdditionalRate] = useState(formatCurrencyInput(config.carAdditionalRate));
  const [motorcycleAdditionalRate, setMotorcycleAdditionalRate] = useState(
    formatCurrencyInput(config.motorcycleAdditionalRate)
  );
  const [additionalChargeUnit, setAdditionalChargeUnit] = useState<AdditionalChargeUnit>(config.additionalChargeUnit);
  const [footerMessage, setFooterMessage] = useState(config.footerMessage);
  const [showCnpjOnReceipt, setShowCnpjOnReceipt] = useState(config.showCnpjOnReceipt);
  const [showAddressOnReceipt, setShowAddressOnReceipt] = useState(config.showAddressOnReceipt);
  const [showBreakdownOnReceipt, setShowBreakdownOnReceipt] = useState(config.showBreakdownOnReceipt);
  const [totalSpots, setTotalSpots] = useState(String(config.totalSpots));
  const [monthlyRevenueGoal, setMonthlyRevenueGoal] = useState(formatCurrencyInput(config.monthlyRevenueGoal));

  const resetFromConfig = (source: ParkingConfig) => {
    setName(source.name);
    setCnpj(source.cnpj);
    setAddress(source.address);
    setBillingMode(source.billingMode);
    setCarRate(formatCurrencyInput(source.carRate));
    setMotorcycleRate(formatCurrencyInput(source.motorcycleRate));
    setCarPeriodRate(formatCurrencyInput(source.carPeriodRate));
    setMotorcyclePeriodRate(formatCurrencyInput(source.motorcyclePeriodRate));
    setPeriodDurationMinutes(String(source.periodDurationMinutes));
    setToleranceMinutes(String(source.toleranceMinutes));
    setCarAdditionalRate(formatCurrencyInput(source.carAdditionalRate));
    setMotorcycleAdditionalRate(formatCurrencyInput(source.motorcycleAdditionalRate));
    setAdditionalChargeUnit(source.additionalChargeUnit);
    setFooterMessage(source.footerMessage);
    setShowCnpjOnReceipt(source.showCnpjOnReceipt);
    setShowAddressOnReceipt(source.showAddressOnReceipt);
    setShowBreakdownOnReceipt(source.showBreakdownOnReceipt);
    setTotalSpots(String(source.totalSpots));
    setMonthlyRevenueGoal(formatCurrencyInput(source.monthlyRevenueGoal));
  };

  // Config agora sincroniza entre dispositivos em segundo plano (ver
  // ParkingConfigContext) — sem essa trava, uma config nova chegando via poll
  // bem no meio de uma edição em andamento apagaria o que o usuário ainda
  // não salvou. `isDirtyRef` (atualizado logo abaixo de `isDirty`) existe só
  // pra esse efeito poder checar o valor mais recente sem precisar depender
  // dele (senão cada tecla digitada reconfigurava o próprio comparador).
  const isDirtyRef = useRef(false);
  // Config "congelada" no momento em que a edição atual começou — usada em
  // handleSave pra detectar se outro dispositivo salvou uma mudança nesse
  // meio tempo (ver conflictConfirmVisible abaixo). Sem isso, salvar sempre
  // sobrescrevia silenciosamente qualquer mudança concorrente.
  const baselineConfigRef = useRef<ParkingConfig>(config);
  useEffect(() => {
    if (isDirtyRef.current) return;
    resetFromConfig(config);
    baselineConfigRef.current = config;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const draftConfig: ParkingConfig = useMemo(
    () => ({
      name: name.trim() || config.name,
      cnpj,
      address,
      billingMode,
      carRate: parseCurrencyInput(carRate),
      motorcycleRate: parseCurrencyInput(motorcycleRate),
      carPeriodRate: parseCurrencyInput(carPeriodRate),
      motorcyclePeriodRate: parseCurrencyInput(motorcyclePeriodRate),
      periodDurationMinutes: parseInt(periodDurationMinutes, 10) || config.periodDurationMinutes,
      toleranceMinutes: parseInt(toleranceMinutes, 10) || 0,
      carAdditionalRate: parseCurrencyInput(carAdditionalRate),
      motorcycleAdditionalRate: parseCurrencyInput(motorcycleAdditionalRate),
      additionalChargeUnit,
      footerMessage: footerMessage.trim() || config.footerMessage,
      showCnpjOnReceipt,
      showAddressOnReceipt,
      showBreakdownOnReceipt,
      // Mesmo padrão de periodDurationMinutes acima: cai pro valor ATUAL da
      // config (não pra 0) quando o campo está vazio/inválido — sem isso,
      // limpar o campo pra reescrever e salvar nesse meio tempo zerava a
      // capacidade/meta configurada (0 em totalSpots significa "não
      // configurado" pro Dashboard, ver ParkingConfig.ts).
      totalSpots: parseInt(totalSpots, 10) || config.totalSpots,
      monthlyRevenueGoal: parseCurrencyInput(monthlyRevenueGoal) || config.monthlyRevenueGoal,
    }),
    [
      name,
      cnpj,
      address,
      billingMode,
      carRate,
      motorcycleRate,
      carPeriodRate,
      motorcyclePeriodRate,
      periodDurationMinutes,
      toleranceMinutes,
      carAdditionalRate,
      motorcycleAdditionalRate,
      additionalChargeUnit,
      footerMessage,
      showCnpjOnReceipt,
      showAddressOnReceipt,
      showBreakdownOnReceipt,
      totalSpots,
      monthlyRevenueGoal,
      config,
    ]
  );

  const changedFieldCount = useMemo(
    () => CONFIG_FIELDS.filter((key) => draftConfig[key] !== config[key]).length,
    [draftConfig, config]
  );
  const isDirty = changedFieldCount > 0;
  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  const [conflictConfirmVisible, setConflictConfirmVisible] = useState(false);

  const performSave = async () => {
    try {
      await updateConfig(draftConfig);
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2200);
    } catch (error) {
      showAlert(
        "Salvo só neste aparelho",
        `${error instanceof Error ? error.message : "Falha ao sincronizar."} As alterações continuam valendo aqui e serão reenviadas ao servidor automaticamente.`
      );
    }
  };

  const handleSave = async () => {
    // Se a config no servidor mudou desde que a edição atual começou (outro
    // dispositivo salvou nesse meio tempo), avisa antes de sobrescrever — sem
    // isso, "Salvar" aqui silenciosamente descartava a mudança concorrente,
    // sem o usuário nem saber que ela existiu.
    const changedRemotely = CONFIG_FIELDS.some((key) => baselineConfigRef.current[key] !== config[key]);
    if (changedRemotely) {
      setConflictConfirmVisible(true);
      return;
    }
    await performSave();
  };

  const handleConfirmSaveAnyway = async () => {
    setConflictConfirmVisible(false);
    await performSave();
  };

  const handleDiscard = () => resetFromConfig(config);

  const handleLogout = () => setLogoutConfirmVisible(true);

  const subscription = trialStatus?.subscription;
  const isActive = subscription?.isActive ?? false;

  const showTarifaSection = isWideWeb || activeTab === "tarifa";
  const showComprovanteSection = isWideWeb || activeTab === "comprovante";
  const showContaSection = isWideWeb || activeTab === "conta";

  const currentToleranceMinutes = parseInt(toleranceMinutes, 10) || 0;
  // Reflete a tarifa do modo PADRÃO (billingMode) — cada veículo pode escolher
  // o outro modo na entrada e usar a tarifa correspondente, mas esses
  // cards só ilustram o que vale por padrão para uma entrada nova.
  const currentCarRate = billingMode === "hourly" ? parseCurrencyInput(carRate) : parseCurrencyInput(carPeriodRate);
  const currentCarAdditionalRate = parseCurrencyInput(carAdditionalRate);
  const currentMotorcycleRate =
    billingMode === "hourly" ? parseCurrencyInput(motorcycleRate) : parseCurrencyInput(motorcyclePeriodRate);

  const heroCard = isWideWeb ? (
    <View style={styles.statsGrid}>
      <View style={[styles.statCell, styles.statCellLight]}>
        <Text style={styles.statEyebrowLight}>Cobrança atual</Text>
        <Text style={styles.statValueLight}>
          {billingMode === "hourly" ? "Por hora" : formatDurationBadge(parseInt(periodDurationMinutes, 10) || 0)}
        </Text>
        <View style={styles.statSubRow}>
          <View style={styles.statDot} />
          <Text style={styles.statSubLight}>{currentToleranceMinutes} min de tolerância</Text>
        </View>
      </View>

      <LinearGradient
        colors={[ticketColors.accentGradientStart, ticketColors.accentGradientMid, ticketColors.accentGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.statCell, styles.statCellGold]}
      >
        <Text style={styles.statEyebrowGold}>Carro · {billingMode === "hourly" ? "1ª hora" : "período"}</Text>
        <Text style={styles.statValueGold}>{CURRENCY_FORMATTER.format(currentCarRate)}</Text>
        <Text style={styles.statSubGold}>
          + {CURRENCY_FORMATTER.format(currentCarAdditionalRate)} por{" "}
          {additionalChargeUnit === "hour" ? "hora extra" : "minuto extra"}
        </Text>
      </LinearGradient>

      <View style={[styles.statCell, styles.statCellDark]}>
        <View style={styles.statDarkIcon}>
          <Ionicons name="time-outline" size={20} color={ticketColors.accent} />
        </View>
        <View style={styles.statDarkTextGroup}>
          <Text style={styles.statDarkTitle}>
            {isActive
              ? "Plano ativo"
              : daysRemaining > 0
              ? `${daysRemaining} dias grátis restantes`
              : "Período gratuito encerrado"}
          </Text>
          <Text style={styles.statDarkSubtitle}>
            {isActive ? "Assinatura mensal em dia" : "Ative para não perder o histórico."}
          </Text>
        </View>
        {!isActive && (
          <Pressable style={styles.statDarkButton} onPress={() => router.push("/checkout")}>
            <Text style={styles.statDarkButtonLabel}>Ativar</Text>
          </Pressable>
        )}
      </View>
    </View>
  ) : (
    <>
      {!isActive && (
        <View style={styles.trialBanner}>
          <Ionicons name="time-outline" size={20} color={ticketColors.accent} />
          <View style={styles.trialTextGroup}>
            <Text style={styles.trialTitle}>
              {daysRemaining > 0 ? `${daysRemaining} dias grátis restantes` : "Seu período gratuito terminou"}
            </Text>
            <Text style={styles.trialSubtitle}>Ative e não perca o histórico.</Text>
          </View>
          <Pressable style={styles.trialButton} onPress={() => router.push("/checkout")}>
            <Text style={styles.trialButtonLabel}>Ativar</Text>
          </Pressable>
        </View>
      )}

      <LinearGradient
        colors={[ticketColors.accentGradientStart, ticketColors.accentGradientMid, ticketColors.accentGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroGoldCard}
      >
        <Text style={styles.heroEyebrow}>Carro · {billingMode === "hourly" ? "1ª hora" : "cobrança atual"}</Text>
        <Text style={styles.heroValue}>{CURRENCY_FORMATTER.format(currentCarRate)}</Text>
        <Text style={styles.heroSub}>
          {billingMode === "hourly" ? "Por hora" : formatDurationBadge(parseInt(periodDurationMinutes, 10) || 0)} ·{" "}
          {currentToleranceMinutes} min de tolerância
        </Text>
        <View style={styles.heroFootRow}>
          <Text style={styles.heroFootText}>
            + {CURRENCY_FORMATTER.format(currentCarAdditionalRate)} por{" "}
            {additionalChargeUnit === "hour" ? "hora extra" : "minuto extra"}
          </Text>
          <Text style={styles.heroFootText}>Moto {CURRENCY_FORMATTER.format(currentMotorcycleRate)}</Text>
        </View>
      </LinearGradient>
    </>
  );

  const empresaCard = (
    <TicketFormCard>
      <Text style={styles.sectionLabel}>Empresa</Text>
      <Text style={styles.caption}>Aparece no topo de todo comprovante.</Text>
      <TicketTextField
        label="Nome do estacionamento"
        icon="business-outline"
        value={name}
        onChangeText={setName}
        placeholder="Go Ticket Park Estacionamento"
        maxLength={40}
      />
      <TicketTextField
        label="CNPJ"
        icon="document-text-outline"
        value={cnpj}
        onChangeText={(text) => setCnpj(maskCnpj(text))}
        placeholder="00.000.000/0000-00"
        keyboardType="number-pad"
      />
      <TicketTextField
        label="Endereço (opcional)"
        icon="location-outline"
        value={address}
        onChangeText={setAddress}
        placeholder="Av. Ana Costa, 120 — Santos/SP"
        maxLength={48}
      />
    </TicketFormCard>
  );

  const tarifaCards = (
    <>
      <TicketFormCard>
        <Text style={styles.sectionLabel}>Modelo de cobrança</Text>
        <Text style={styles.caption}>
          Cada veículo escolhe "Por Hora" ou "Por Período" na própria entrada — os dois podem coexistir no pátio. Aqui
          embaixo é só o padrão sugerido para uma entrada nova e as tarifas de cada modelo (independentes entre si).
        </Text>

        <TicketSegmentedControl
          value={billingMode}
          onChange={setBillingMode}
          options={[
            { value: "hourly", label: "Por Hora", icon: "time-outline" },
            { value: "period", label: "Por Período", icon: "calendar-outline" },
          ]}
        />

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Duração do período</Text>
          <View style={styles.chipsRow}>
            {PERIOD_PRESETS.map((preset) => {
              const isPresetActive = periodDurationMinutes === String(preset.minutes);
              return (
                <Pressable
                  key={preset.label}
                  onPress={() => setPeriodDurationMinutes(String(preset.minutes))}
                  style={[styles.chip, isPresetActive && styles.chipActive]}
                >
                  <Text style={[styles.chipLabel, isPresetActive && styles.chipLabelActive]}>{preset.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={styles.fieldLabel}>Tarifa — Por Hora (1ª hora)</Text>
        <View style={styles.rateRow}>
          <View style={styles.rateField}>
            <TicketTextField
              label="Carro — 1ª hora"
              icon="car-outline"
              prefix="R$"
              value={carRate}
              onChangeText={(text) => setCarRate(sanitizeCurrencyInput(text))}
              placeholder="10,00"
              keyboardType="decimal-pad"
            />
          </View>
          <View style={styles.rateField}>
            <TicketTextField
              label="Moto — 1ª hora"
              icon="bicycle-outline"
              prefix="R$"
              value={motorcycleRate}
              onChangeText={(text) => setMotorcycleRate(sanitizeCurrencyInput(text))}
              placeholder="6,00"
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <Text style={styles.fieldLabel}>Tarifa — Por Período</Text>
        <View style={styles.rateRow}>
          <View style={styles.rateField}>
            <TicketTextField
              label="Carro — período"
              icon="car-outline"
              prefix="R$"
              value={carPeriodRate}
              onChangeText={(text) => setCarPeriodRate(sanitizeCurrencyInput(text))}
              placeholder="70,00"
              keyboardType="decimal-pad"
            />
          </View>
          <View style={styles.rateField}>
            <TicketTextField
              label="Moto — período"
              icon="bicycle-outline"
              prefix="R$"
              value={motorcyclePeriodRate}
              onChangeText={(text) => setMotorcyclePeriodRate(sanitizeCurrencyInput(text))}
              placeholder="40,00"
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <TicketTextField
          label="Tempo de tolerância (minutos)"
          icon="timer-outline"
          value={toleranceMinutes}
          onChangeText={(text) => setToleranceMinutes(sanitizeMinutesInput(text))}
          placeholder="15"
          keyboardType="number-pad"
        />
        <Text style={styles.caption}>
          Minutos após o fim da base (1ª hora ou período, conforme o veículo) antes de começar a cobrar o excedente.
        </Text>

        <View style={styles.dash} />

        <Text style={styles.sectionLabel}>Excedente</Text>
        <Text style={styles.caption}>Cobrado quando a permanência passa da base mais a tolerância.</Text>

        <TicketSegmentedControl
          value={additionalChargeUnit}
          onChange={setAdditionalChargeUnit}
          options={[
            { value: "hour", label: "Por hora/fração" },
            { value: "minute", label: "Por minuto" },
          ]}
        />

        <View style={styles.rateRow}>
          <View style={styles.rateField}>
            <TicketTextField
              label="Carro"
              icon="car-outline"
              prefix="R$"
              value={carAdditionalRate}
              onChangeText={(text) => setCarAdditionalRate(sanitizeCurrencyInput(text))}
              placeholder="10,00"
              keyboardType="decimal-pad"
            />
          </View>
          <View style={styles.rateField}>
            <TicketTextField
              label="Moto"
              icon="bicycle-outline"
              prefix="R$"
              value={motorcycleAdditionalRate}
              onChangeText={(text) => setMotorcycleAdditionalRate(sanitizeCurrencyInput(text))}
              placeholder="6,00"
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {!isWideWeb && (
          <TicketButton
            label="Testar no comprovante"
            icon="receipt-outline"
            variant="secondary"
            onPress={() => setActiveTab("comprovante")}
          />
        )}
      </TicketFormCard>

      <TicketFormCard>
        <Text style={styles.sectionLabel}>Painel</Text>
        <Text style={styles.caption}>Usados no anel de ocupação e na meta do mês do Painel.</Text>

        <TicketTextField
          label="Total de vagas do pátio"
          icon="grid-outline"
          value={totalSpots}
          onChangeText={(text) => setTotalSpots(sanitizeMinutesInput(text))}
          placeholder="60"
          keyboardType="number-pad"
        />
        <TicketTextField
          label="Meta de faturamento mensal"
          icon="trending-up-outline"
          prefix="R$"
          value={monthlyRevenueGoal}
          onChangeText={(text) => setMonthlyRevenueGoal(sanitizeCurrencyInput(text))}
          placeholder="25000,00"
          keyboardType="decimal-pad"
        />
      </TicketFormCard>
    </>
  );

  const comprovanteCards = (
    <>
      <TicketFormCard>
        <Text style={styles.sectionLabel}>Rodapé e detalhes</Text>
        <Text style={styles.caption}>O que o cliente leva na mão.</Text>

        <View style={styles.field}>
          <TicketTextField
            label="Mensagem do rodapé"
            value={footerMessage}
            onChangeText={(text) => setFooterMessage(text.slice(0, 120))}
            placeholder="Obrigado pela preferência! Volte sempre."
            multiline
            numberOfLines={3}
            maxLength={120}
          />
          <Text style={styles.counter}>{footerMessage.length}/120</Text>
        </View>

        <TicketSwitchRow
          label="Mostrar CNPJ"
          description="Necessário para comprovante fiscal."
          value={showCnpjOnReceipt}
          onValueChange={setShowCnpjOnReceipt}
        />
        <TicketSwitchRow
          label="Mostrar endereço"
          description="Sai abaixo do nome do estacionamento."
          value={showAddressOnReceipt}
          onValueChange={setShowAddressOnReceipt}
        />
        <TicketSwitchRow
          label="Detalhar o cálculo"
          description="Mostra base, excedente e permanência."
          value={showBreakdownOnReceipt}
          onValueChange={setShowBreakdownOnReceipt}
          bordered={false}
        />
      </TicketFormCard>

      <TicketFormCard>
        <ComprovantePreviewCard config={draftConfig} />
      </TicketFormCard>
    </>
  );

  const contaCards = (
    <>
      <TicketFormCard>
        <Text style={styles.sectionLabel}>Conta</Text>
        <View style={styles.accountRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initialFromEmail(user?.email)}</Text>
          </View>
          <Text style={styles.accountEmail}>{user?.email}</Text>
        </View>
        <TicketButton label="Sair da conta" icon="log-out-outline" variant="danger" onPress={handleLogout} />
        <TicketButton
          label="Excluir minha conta e meus dados"
          icon="trash-outline"
          variant="secondary"
          tintColor={ticketColors.danger}
          onPress={() => setDeleteAccountVisible(true)}
        />
      </TicketFormCard>

      {!isActive && (
        <TicketFormCard>
          <Text style={styles.sectionLabel}>Plano</Text>
          <Text style={styles.caption}>
            Teste gratuito · {daysRemaining} dia(s) restante(s). Depois disso, o pátio para de aceitar novas entradas.
          </Text>
          <TicketButton
            label={`Assinar por ${CURRENCY_FORMATTER.format(MONTHLY_PLAN_PRICE)}/mês`}
            onPress={() => router.push("/checkout")}
          />
          <Text style={styles.captionCenter}>Cancele quando quiser, sem fidelidade.</Text>
        </TicketFormCard>
      )}

      <TicketFormCard>
        <Text style={styles.sectionLabel}>Suporte</Text>
        <Text style={styles.caption}>
          WhatsApp {SUPPORT_WHATSAPP_DISPLAY} · {SUPPORT_EMAIL}
        </Text>
        <TicketButton
          label="Falar no WhatsApp"
          icon="logo-whatsapp"
          variant="secondary"
          tintColor="#25D366"
          onPress={() => openSupportWhatsApp()}
        />
        <TicketButton
          label="Enviar e-mail"
          icon="mail-outline"
          variant="secondary"
          tintColor="#3B82F6"
          onPress={() => openSupportEmail()}
        />
      </TicketFormCard>

      <View style={styles.footerRow}>
        <Pressable onPress={() => router.push("/privacy-policy")}>
          <Text style={styles.footerLink}>Política de privacidade</Text>
        </Pressable>
        <Text style={styles.footerVersion}>
          {APP_NAME} {Constants.expoConfig?.version ?? ""}
        </Text>
      </View>
    </>
  );

  return (
    <PageBackground>
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={isWideWeb ? styles.contentWide : styles.contentNarrow}
          keyboardShouldPersistTaps="handled"
        >
          {isWideWeb ? (
            <View style={styles.pageHeadRow}>
              <View>
                <Text style={styles.title}>Ajustes</Text>
                <Text style={styles.subtitle}>
                  Defina como o {APP_NAME} cobra cada veículo e o que sai no comprovante.
                </Text>
              </View>
              <Pressable style={styles.secondaryHeaderButton} onPress={() => router.push("/(tabs)")}>
                <Text style={styles.secondaryHeaderButtonLabel}>Ver painel</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.title}>Ajustes</Text>
          )}

          {!isWideWeb && (
            <View style={styles.tabsRow}>
              {TABS.map((tab) => {
                const isActiveTab = tab.key === activeTab;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    style={[styles.tabButton, isActiveTab && styles.tabButtonActive]}
                  >
                    <Text style={[styles.tabLabel, isActiveTab && styles.tabLabelActive]}>{tab.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {showTarifaSection && heroCard}

          {isWideWeb ? (
            <View style={styles.wideCols}>
              <View style={styles.wideMain}>
                {empresaCard}
                {tarifaCards}
                {comprovanteCards}
                {contaCards}
              </View>
              <View style={styles.widePreviewCol}>
                <PermanenceSimulatorCard
                  carPeriodRate={draftConfig.carPeriodRate}
                  motorcyclePeriodRate={draftConfig.motorcyclePeriodRate}
                  periodDurationMinutes={draftConfig.periodDurationMinutes}
                  carRate={draftConfig.carRate}
                  motorcycleRate={draftConfig.motorcycleRate}
                />
              </View>
            </View>
          ) : (
            <>
              {showComprovanteSection && empresaCard}
              {showTarifaSection && tarifaCards}
              {showComprovanteSection && comprovanteCards}
              {showComprovanteSection && (
                <PermanenceSimulatorCard
                  carPeriodRate={draftConfig.carPeriodRate}
                  motorcyclePeriodRate={draftConfig.motorcyclePeriodRate}
                  periodDurationMinutes={draftConfig.periodDurationMinutes}
                  carRate={draftConfig.carRate}
                  motorcycleRate={draftConfig.motorcycleRate}
                />
              )}
              {showContaSection && contaCards}
            </>
          )}
        </ScrollView>

        {isDirty && (
          <UnsavedChangesBar
            changeCount={changedFieldCount}
            saving={saving}
            onDiscard={handleDiscard}
            onSave={handleSave}
          />
        )}
      </KeyboardAvoidingView>

      <Toast visible={toastVisible} message="Alterações salvas" />

      <ConfirmDialog
        visible={logoutConfirmVisible}
        title="Sair da conta"
        message="Deseja realmente sair?"
        confirmLabel="Sair"
        onConfirm={() => {
          setLogoutConfirmVisible(false);
          logout();
        }}
        onCancel={() => setLogoutConfirmVisible(false)}
      />

      <ConfirmDialog
        visible={conflictConfirmVisible}
        title="Configuração alterada em outro dispositivo"
        message="Alguém salvou uma mudança na configuração do pátio enquanto você editava. Salvar agora vai sobrescrever essa mudança com o que está nesta tela. Quer salvar mesmo assim?"
        confirmLabel="Salvar mesmo assim"
        cancelLabel="Cancelar"
        destructive
        onConfirm={handleConfirmSaveAnyway}
        onCancel={() => setConflictConfirmVisible(false)}
      />

      <DeleteAccountDialog
        visible={deleteAccountVisible}
        accountEmail={user?.email}
        onConfirm={async () => {
          await deleteAccount();
          setDeleteAccountVisible(false);
        }}
        onCancel={() => setDeleteAccountVisible(false)}
      />
    </SafeAreaView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  contentNarrow: {
    padding: 16,
    gap: 16,
    width: "100%",
    maxWidth: FORM_MAX_WIDTH,
    alignSelf: "center",
  },
  contentWide: {
    padding: 24,
    paddingBottom: 48,
    gap: 20,
    width: "100%",
    maxWidth: WIDE_CONTENT_MAX_WIDTH,
    alignSelf: "center",
  },
  pageHeadRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.pageTitle,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: bodyFont("medium"),
    color: ticketColors.pageTitleMuted,
    marginTop: 4,
  },
  secondaryHeaderButton: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.card,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
  },
  secondaryHeaderButtonLabel: {
    fontSize: 13.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  tabsRow: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: ticketColors.grayBg,
    borderRadius: 14,
    padding: 5,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: ticketColors.accent,
  },
  tabLabel: {
    fontSize: 13.5,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textMuted,
  },
  tabLabelActive: {
    color: ticketColors.accentText,
    fontFamily: bodyFont("bold"),
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: titleFont("bold"),
    color: ticketColors.textPrimary,
  },
  caption: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  captionCenter: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
    textAlign: "center",
  },
  counter: {
    fontSize: 11,
    fontFamily: bodyFont("semibold"),
    color: ticketColors.textFaint,
    textAlign: "right",
    marginTop: -8,
  },
  rateRow: {
    flexDirection: "row",
    gap: 12,
  },
  rateField: {
    flex: 1,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ticketColors.inputBorder,
    backgroundColor: ticketColors.inputBackground,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: ticketColors.accent,
    borderColor: ticketColors.accent,
  },
  chipLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textMuted,
  },
  chipLabelActive: {
    color: ticketColors.accentText,
  },
  dash: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: ticketColors.inputBorder,
    marginVertical: 4,
  },
  trialBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: ticketColors.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...cardShadow,
  },
  trialTextGroup: {
    flex: 1,
    gap: 2,
  },
  trialTitle: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.textPrimary,
  },
  trialSubtitle: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  trialButton: {
    backgroundColor: ticketColors.accent,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  trialButtonLabel: {
    fontSize: 13,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  heroGoldCard: {
    borderRadius: radius.xl,
    padding: 18,
    gap: 4,
    shadowColor: "#FF8A3D",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 4,
  },
  heroEyebrow: {
    fontSize: 10.5,
    fontFamily: bodyFont("bold"),
    letterSpacing: 1,
    textTransform: "uppercase",
    color: "#1B120699",
  },
  heroValue: {
    fontSize: 28,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.accentText,
    marginTop: 2,
  },
  heroSub: {
    fontSize: 12.5,
    fontFamily: bodyFont("semibold"),
    color: "#1B1206B3",
  },
  heroFootRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderTopColor: "#1B12062E",
  },
  heroFootText: {
    fontSize: 12.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCell: {
    flexGrow: 1,
    flexBasis: 240,
    borderRadius: radius.xl,
    padding: 18,
    gap: 6,
  },
  statCellLight: {
    backgroundColor: ticketColors.card,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
  },
  statCellGold: {
    shadowColor: "#FF8A3D",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 4,
  },
  statCellDark: {
    backgroundColor: ticketColors.navy,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255, 255, 255, 0.15)",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  statEyebrowLight: {
    fontSize: 10.5,
    fontFamily: bodyFont("bold"),
    letterSpacing: 1,
    textTransform: "uppercase",
    color: ticketColors.textFaint,
  },
  statValueLight: {
    fontSize: 22,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
  },
  statSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ticketColors.green,
  },
  statSubLight: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  statEyebrowGold: {
    fontSize: 10.5,
    fontFamily: bodyFont("bold"),
    letterSpacing: 1,
    textTransform: "uppercase",
    color: "#1B120699",
  },
  statValueGold: {
    fontSize: 22,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.accentText,
  },
  statSubGold: {
    fontSize: 12,
    fontFamily: bodyFont("semibold"),
    color: "#1B1206B3",
  },
  statDarkIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    flexShrink: 0,
  },
  statDarkTextGroup: {
    flex: 1,
    gap: 2,
  },
  statDarkTitle: {
    fontSize: 13.5,
    fontFamily: bodyFont("bold"),
    color: "#FFFFFF",
  },
  statDarkSubtitle: {
    fontSize: 12,
    fontFamily: bodyFont("medium"),
    color: "rgba(255, 255, 255, 0.55)",
  },
  statDarkButton: {
    borderRadius: 999,
    backgroundColor: ticketColors.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  statDarkButtonLabel: {
    fontSize: 12.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentText,
  },
  wideCols: {
    flexDirection: "row",
    gap: 22,
    alignItems: "flex-start",
  },
  wideMain: {
    flex: 1,
    gap: 16,
    minWidth: 0,
  },
  widePreviewCol: {
    width: 340,
    gap: 22,
    ...(Platform.OS === "web" ? ({ position: "sticky", top: 24 } as object) : null),
  },
  accountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.cardAlt,
  },
  avatarText: {
    fontSize: 14,
    fontFamily: titleFont("extrabold"),
    color: ticketColors.textPrimary,
  },
  accountEmail: {
    fontSize: 13,
    fontFamily: bodyFont("medium"),
    color: ticketColors.textMuted,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  footerLink: {
    fontSize: 12,
    color: ticketColors.pageTitleMuted,
    textDecorationLine: "underline",
  },
  footerVersion: {
    fontSize: 12,
    color: ticketColors.pageTitleMuted,
  },
});
