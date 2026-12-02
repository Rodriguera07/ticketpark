import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ticketColors, radius } from "@/presentation/theme/ticketPalette";
import { useReducedMotion } from "@/presentation/hooks/useReducedMotion";
import { bodyFont } from "@/presentation/theme/fonts";

export type ToastTone = "success" | "error";

export interface ToastAction {
  label: string;
  onPress: () => void;
}

interface ToastProps {
  visible: boolean;
  message: string;
  tone?: ToastTone;
  action?: ToastAction;
}

const TONE_ICON: Record<ToastTone, keyof typeof Ionicons.glyphMap> = {
  success: "checkmark-circle",
  error: "alert-circle",
};

const TONE_ICON_COLOR: Record<ToastTone, string> = {
  success: ticketColors.accentAlt,
  error: "#FF8A80",
};

/**
 * Notificação flutuante não-bloqueante (ex: resultado de impressão) — no
 * lugar de showAlert/window.alert, que no navegador vira o diálogo feio
 * nativo "localhost diz...". Some sozinha; não precisa de toque pra fechar.
 */
export function Toast({ visible, message, tone = "success", action }: ToastProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: reducedMotion ? 0 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, reducedMotion, anim]);

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { bottom: 24 + insets.bottom },
        {
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
        },
      ]}
    >
      <View style={styles.toast}>
        <Ionicons name={TONE_ICON[tone]} size={20} color={TONE_ICON_COLOR[tone]} />
        <Text style={styles.text} numberOfLines={3}>
          {message}
        </Text>
        {action && (
          <Pressable onPress={action.onPress} hitSlop={8} style={styles.actionButton}>
            <Text style={styles.actionLabel}>{action.label}</Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: 420,
    backgroundColor: ticketColors.navy,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: ticketColors.cardBorder,
    paddingHorizontal: 16,
    paddingVertical: 13,
    shadowColor: "#000000",
    shadowOpacity: 0.5,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  text: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: bodyFont("bold"),
    color: "#FFFFFF",
  },
  actionButton: {
    paddingHorizontal: 4,
  },
  actionLabel: {
    fontSize: 13.5,
    fontFamily: bodyFont("bold"),
    color: ticketColors.accentAlt,
    textTransform: "uppercase",
  },
});
