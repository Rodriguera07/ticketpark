import { Platform, StyleSheet, View } from "react-native";
import { Tabs, Slot } from "expo-router";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { Sidebar } from "@/presentation/components/dashboard/Sidebar";
import { MobileTabBar } from "@/presentation/components/dashboard/MobileTabBar";
import { ParkingConfigProvider } from "@/presentation/contexts/ParkingConfigContext";
import { TicketsProvider } from "@/presentation/contexts/TicketsContext";

export default function TabsLayout() {
  return (
    <ParkingConfigProvider>
      <TicketsProvider>{Platform.OS === "web" ? <WebDashboardLayout /> : <MobileTabsNavigator />}</TicketsProvider>
    </ParkingConfigProvider>
  );
}

function WebDashboardLayout() {
  return (
    <View style={styles.webRow}>
      <Sidebar />
      <View style={styles.webContent}>
        <Slot />
      </View>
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
});
