import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { Tabs, Slot } from "expo-router";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { WEB_NARROW_BREAKPOINT } from "@/shared/constants/app";
import { Sidebar } from "@/presentation/components/dashboard/Sidebar";
import { MobileTabBar, WebMobileTabBar } from "@/presentation/components/dashboard/MobileTabBar";
import { ParkingConfigProvider } from "@/presentation/contexts/ParkingConfigContext";
import { TicketsProvider } from "@/presentation/contexts/TicketsContext";
import { ReservationsProvider } from "@/presentation/contexts/ReservationsContext";
import { ResponsiveLayoutProvider } from "@/presentation/contexts/ResponsiveLayoutContext";

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  // Fora da web, sempre "estreito": usa a navegação nativa por abas, sem
  // sidebar nem hamburguer — a distinção só existe dentro do app web.
  const isWideWeb = Platform.OS === "web" && width >= WEB_NARROW_BREAKPOINT;

  return (
    <ParkingConfigProvider>
      <TicketsProvider>
        <ReservationsProvider>
          <ResponsiveLayoutProvider isWideWeb={isWideWeb}>
            {Platform.OS === "web" ? <WebDashboardLayout isWideWeb={isWideWeb} /> : <MobileTabsNavigator />}
          </ResponsiveLayoutProvider>
        </ReservationsProvider>
      </TicketsProvider>
    </ParkingConfigProvider>
  );
}

function WebDashboardLayout({ isWideWeb }: { isWideWeb: boolean }) {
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

  // Abaixo do breakpoint, a web fica idêntica ao app nativo: cada tela cuida
  // do próprio cabeçalho e a navegação vira a barra de abas inferior (em vez
  // do sidebar/hamburguer da web larga), então quem abre o site pelo celular
  // vê exatamente a mesma tela do app.
  return (
    <View style={styles.narrowContainer}>
      <View style={styles.narrowContent}>
        <Slot />
      </View>
      <WebMobileTabBar />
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
      {/* Sem botão fixo na barra (MobileTabBar só desenha os 5 itens de
      TAB_ORDER) — acessível via navegação a partir do Painel/Entrada. */}
      <Tabs.Screen name="reservas" options={{ title: "Reservas" }} />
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
  narrowContent: {
    flex: 1,
  },
});
