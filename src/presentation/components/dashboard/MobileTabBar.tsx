import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { colors } from "@/presentation/theme/colors";
import { ticketColors } from "@/presentation/theme/ticketPalette";

const TAB_ORDER = ["index", "relatorios", "entrada", "historico", "ajustes"] as const;

const TAB_META: Record<(typeof TAB_ORDER)[number], { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  index: { label: "Painel", icon: "grid-outline" },
  relatorios: { label: "Relatórios", icon: "bar-chart-outline" },
  entrada: { label: "Nova entrada", icon: "add" },
  historico: { label: "Histórico", icon: "time-outline" },
  ajustes: { label: "Ajustes", icon: "settings-outline" },
};

export function MobileTabBar({ state, navigation }: BottomTabBarProps) {
  const routesByName = new Map(state.routes.map((route, index) => [route.name, { route, index }]));

  return (
    <View style={styles.bar}>
      {TAB_ORDER.map((name) => {
        const entry = routesByName.get(name);
        if (!entry) return null;
        const { route, index } = entry;
        const meta = TAB_META[name];
        const isFocused = state.index === index;

        const handlePress = () => {
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        if (name === "entrada") {
          return (
            <Pressable key={name} onPress={handlePress} style={styles.centerItem}>
              <View style={styles.centerButton}>
                <Ionicons name="add" size={28} color={ticketColors.accentText} />
              </View>
              <Text style={styles.centerLabel}>{meta.label}</Text>
            </Pressable>
          );
        }

        return (
          <Pressable key={name} onPress={handlePress} style={styles.item}>
            <Ionicons name={meta.icon} size={22} color={isFocused ? ticketColors.accent : colors.textSecondary} />
            <Text style={[styles.label, isFocused && styles.labelActive]}>{meta.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: "#0E1A24",
    borderTopWidth: 1,
    borderTopColor: "rgba(244, 239, 226, 0.08)",
    paddingTop: 8,
    paddingBottom: 10,
    paddingHorizontal: 4,
  },
  item: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  labelActive: {
    color: ticketColors.accent,
    fontWeight: "700",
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
    borderColor: "#0E1A24",
  },
  centerLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: ticketColors.accent,
  },
});
