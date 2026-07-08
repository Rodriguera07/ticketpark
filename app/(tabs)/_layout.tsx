import { Platform, StyleSheet, View } from "react-native";
import { Tabs, Slot } from "expo-router";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { MobileTabBar, WebMobileTabBar } from "@/presentation/components/dashboard/MobileTabBar";
import { ParkingConfigProvider } from "@/presentation/contexts/ParkingConfigContext";
import { TicketsProvider } from "@/presentation/contexts/TicketsContext";

export default function TabsLayout() {
  return (
    <ParkingConfigProvider>
      <TicketsProvider>{Platform.OS === "web" ? <WebDashboardLayout /> : <MobileTabsNavigator />}</TicketsProvider>
    </ParkingConfigProvider>
  );
}

// A web usa sempre o mesmo layout do app nativo (Slot + barra de abas
// inferior), em qualquer largura de tela — o painel do pátio não vira um
// dashboard de desktop à parte, fica idêntico ao app em qualquer dispositivo.
function WebDashboardLayout() {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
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
    </Tabs>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ticketColors.pageBackground,
  },
  content: {
    flex: 1,
  },
});
