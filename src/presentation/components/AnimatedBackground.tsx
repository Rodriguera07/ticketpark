import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, StyleSheet, View, ViewStyle } from "react-native";

interface Blob {
  size: number;
  color: string;
  duration: number;
  floatDistance: number;
  delay: number;
  position: ViewStyle;
}

const BLOBS: Blob[] = [
  {
    size: 280,
    color: "rgba(242, 169, 37, 0.16)",
    duration: 7000,
    floatDistance: 20,
    delay: 0,
    position: { top: -70, left: -70 },
  },
  {
    size: 240,
    color: "rgba(60, 110, 145, 0.22)",
    duration: 8500,
    floatDistance: 24,
    delay: 400,
    position: { bottom: -50, right: -60 },
  },
  {
    size: 190,
    color: "rgba(242, 169, 37, 0.10)",
    duration: 6500,
    floatDistance: 16,
    delay: 900,
    position: { top: "38%", right: -80 },
  },
  {
    size: 160,
    color: "rgba(60, 110, 145, 0.16)",
    duration: 9000,
    floatDistance: 18,
    delay: 1300,
    position: { bottom: "16%", left: -60 },
  },
];

function FloatingBlob({ blob }: { blob: Blob }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: blob.duration,
          delay: blob.delay,
          easing: Easing.inOut(Easing.sin),
          // O driver nativo não roda transforms fora da UI thread na web,
          // então usamos JS driver ali para evitar warnings/no-ops do RNW.
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: blob.duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: Platform.OS !== "web",
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [blob, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, blob.floatDistance] });
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <Animated.View
      style={[
        styles.blob,
        blob.position,
        {
          width: blob.size,
          height: blob.size,
          borderRadius: blob.size / 2,
          backgroundColor: blob.color,
          transform: [{ translateY }, { scale }],
        },
      ]}
    />
  );
}

// Fundo decorativo com formas flutuando lentamente atrás do conteúdo da tela
// inicial (login/cadastro). Puramente visual — pointerEvents "none" garante
// que não intercepta toques nem cliques do formulário por cima.
export function AnimatedBackground() {
  return (
    <View style={styles.container} pointerEvents="none">
      {BLOBS.map((blob, index) => (
        <FloatingBlob key={index} blob={blob} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  blob: {
    position: "absolute",
  },
});
