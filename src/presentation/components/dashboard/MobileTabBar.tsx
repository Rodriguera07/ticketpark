import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { router, useSegments } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { gradients, ink, ticketColors } from "@/presentation/theme/ticketPalette";
import { fontFamily } from "@/presentation/theme/fonts";

const TAB_ORDER = ["index", "relatorios", "entrada", "historico", "ajustes"] as const;
type TabName = (typeof TAB_ORDER)[number];

const TAB_META: Record<TabName, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  index: { label: "Painel", icon: "grid-outline" },
  relatorios: { label: "Relatórios", icon: "bar-chart-outline" },
  entrada: { label: "Nova entrada", icon: "add" },
  historico: { label: "Histórico", icon: "time-outline" },
  ajustes: { label: "Ajustes", icon: "settings-outline" },
};

interface TabBarViewProps {
  activeName: string;
  onPress: (name: TabName) => void;
}

// Visual compartilhado pela barra de abas nativa (dentro do Tabs do
// react-navigation) e pela versão web estreita (navegação por Slot do
// expo-router) — garante que o app no navegador do celular fique idêntico
// ao app nativo, em vez de reaproveitar o sidebar/hamburguer da web larga.
function TabBarView({ activeName, onPress }: TabBarViewProps) {
  // Em Android com a barra de navegação clássica de 3 botões, esses insets
  // reservam o espaço que o sistema ocupa por baixo — sem isso a barra do
  // sistema fica sobreposta aos itens da direita (Histórico/Ajustes),
  // impedindo o toque. Mantém o padding visual de 10 como mínimo (gesture
  // nav/iOS já devolvem inset 0 ou já contam a home indicator).
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(10, insets.bottom) }]}>
      {TAB_ORDER.map((name) => {
        const meta = TAB_META[name];
        const isFocused = name === activeName;

        if (name === "entrada") {
          return (
            <Pressable key={name} onPress={() => onPress(name)} style={styles.centerItem}>
              <LinearGradient colors={gradients.signal} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.centerButton}>
                <Ionicons name="add" size={28} color={ink} />
              </LinearGradient>
              <Text style={styles.centerLabel}>{meta.label}</Text>
            </Pressable>
          );
        }

        return (
          <Pressable key={name} onPress={() => onPress(name)} style={styles.item}>
            <Ionicons name={meta.icon} size={22} color={isFocused ? ticketColors.accent : ticketColors.textFaint} />
            <Text style={[styles.label, isFocused && styles.labelActive]}>{meta.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MobileTabBar({ state, navigation }: BottomTabBarProps) {
  const routesByName = new Map(state.routes.map((route, index) => [route.name, { route, index }]));
  const activeRouteName = state.routes[state.index]?.name ?? "index";

  const handlePress = (name: TabName) => {
    const entry = routesByName.get(name);
    if (!entry) return;
    const { route, index } = entry;
    const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (state.index !== index && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  return <TabBarView activeName={activeRouteName} onPress={handlePress} />;
}

// Equivalente ao MobileTabBar acima, mas para a área (tabs) na web: ali a
// navegação é feita por rotas do expo-router (Slot), não pelo Tabs do
// react-navigation, então a ativação/troca de aba usa segments + router.push.
const TAB_HREFS: Record<TabName, "/(tabs)" | "/(tabs)/relatorios" | "/(tabs)/entrada" | "/(tabs)/historico" | "/(tabs)/ajustes"> = {
  index: "/(tabs)",
  relatorios: "/(tabs)/relatorios",
  entrada: "/(tabs)/entrada",
  historico: "/(tabs)/historico",
  ajustes: "/(tabs)/ajustes",
};

export function WebMobileTabBar() {
  const segments = useSegments();
  const activeSegment = segments[segments.length - 1] ?? "index";
  const activeName = activeSegment === "(tabs)" ? "index" : activeSegment;

  const handlePress = (name: TabName) => {
    router.push(TAB_HREFS[name]);
  };

  return <TabBarView activeName={activeName} onPress={handlePress} />;
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: ticketColors.card,
    borderTopWidth: 1,
    borderTopColor: ticketColors.line,
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  item: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontFamily: fontFamily("semibold"),
    color: ticketColors.textFaint,
  },
  labelActive: {
    color: ticketColors.accent,
  },
  centerItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    marginTop: -28,
  },
  centerButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ticketColors.accent,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: ticketColors.card,
  },
  centerLabel: {
    fontSize: 11,
    fontFamily: fontFamily("bold"),
    color: ticketColors.accent,
  },
});
