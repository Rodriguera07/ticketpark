import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Tabs, Slot, useSegments } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { WEB_NARROW_BREAKPOINT, APP_NAME } from "@/shared/constants/app";
import { Sidebar } from "@/presentation/components/dashboard/Sidebar";
import { MobileTabBar } from "@/presentation/components/dashboard/MobileTabBar";
import { ParkingConfigProvider } from "@/presentation/contexts/ParkingConfigContext";
import { TicketsProvider } from "@/presentation/contexts/TicketsContext";
import { ResponsiveLayoutProvider } from "@/presentation/contexts/ResponsiveLayoutContext";

const SEGMENT_TITLES: Record<string, string> = {
  index: "Painel",
  entrada: "Nova entrada",
  relatorios: "Relatórios",
  historico: "Histórico",
  ajustes: "Ajustes",
};

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  // Fora da web, sempre "estreito": usa a navegação nativa por abas, sem
  // sidebar nem hamburguer — a distinção só existe dentro do app web.
  const isWideWeb = Platform.OS === "web" && width >= WEB_NARROW_BREAKPOINT;

  return (
    <ParkingConfigProvider>
      <TicketsProvider>
        <ResponsiveLayoutProvider isWideWeb={isWideWeb}>
          {Platform.OS === "web" ? <WebDashboardLayout isWideWeb={isWideWeb} /> : <MobileTabsNavigator />}
        </ResponsiveLayoutProvider>
      </TicketsProvider>
    </ParkingConfigProvider>
  );
}

function WebDashboardLayout({ isWideWeb }: { isWideWeb: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const segments = useSegments();
  const activeSegment = segments[segments.length - 1] ?? "index";

  // Fecha o drawer sozinho quando a navegação muda (clique num item do menu
  // ou botão voltar do navegador), sem precisar que cada tela chame um close.
  useEffect(() => {
    setMenuOpen(false);
  }, [segments]);

  // Acima do breakpoint, se o menu tiver ficado aberto (ex.: redimensionou a
  // janela), fecha — nesse modo a sidebar já fica sempre visível.
  useEffect(() => {
    if (isWideWeb) setMenuOpen(false);
  }, [isWideWeb]);

  if (isWideWeb) {
    return (
      <View style={styles.webRow}>
        <Sidebar />
        <View style={styles.webContent}>
          <Slot />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.narrowContainer}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setMenuOpen(true)}
          hitSlop={12}
          style={styles.menuButton}
          accessibilityLabel="Abrir menu"
        >
          <Ionicons name="menu-outline" size={26} color="#F5F5F0" />
        </Pressable>
        <Text style={styles.topBarTitle}>{SEGMENT_TITLES[activeSegment] ?? APP_NAME}</Text>
        <View style={styles.menuButton} />
      </View>

      <View style={styles.narrowContent}>
        <Slot />
      </View>

      {menuOpen && (
        <>
          <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)} accessibilityLabel="Fechar menu" />
          <View style={styles.drawer}>
            <Sidebar />
          </View>
        </>
      )}
    </View>
  );
}

function MobileTabsNavigator() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <MobileTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: "Painel" }} />
      <Tabs.Screen name="relatorios" options={{ title: "Relatórios" }} />
      <Tabs.Screen name="entrada" options={{ title: "Nova entrada" }} />
      <Tabs.Screen name="historico" options={{ title: "Histórico" }} />
      <Tabs.Screen name="ajustes" options={{ title: "Ajustes" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  webRow: {
    flex: 1,
    flexDirection: "row",
  },
  webContent: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  narrowContainer: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(244, 239, 226, 0.1)",
    backgroundColor: "#0E1A24",
  },
  menuButton: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#F5F5F0",
  },
  narrowContent: {
    flex: 1,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  drawer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    shadowColor: "#000",
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
});
