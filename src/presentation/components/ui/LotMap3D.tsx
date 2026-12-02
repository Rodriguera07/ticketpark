import { useEffect, useRef, useState } from "react";
import { Animated, Easing, LayoutRectangle, Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ticketColors } from "@/presentation/theme/ticketPalette";
import { useReducedMotion } from "@/presentation/hooks/useReducedMotion";

export interface LotSpot {
  key: string | number;
  occupied: boolean;
  vehicleType?: "car" | "motorcycle";
  selected?: boolean;
  /** Destaque pulsante — usado no instante em que um veículo acabou de entrar. */
  isNew?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

export interface LotTilt {
  rotateXDeg: number;
  rotateZDeg: number;
}

export interface IncomingSpot {
  /** Precisa bater com a `key` de uma vaga vazia (não-ocupada) em `spots`. */
  key: string | number;
  vehicleType?: "car" | "motorcycle";
}

interface LotMap3DProps {
  columns: number;
  spots: LotSpot[];
  /** `null`/"flat" = vista "Planta" (sem inclinação 3D). */
  tilt: LotTilt | null;
  style?: StyleProp<ViewStyle>;
  /** Vaga vazia onde um carro anima entrando e estacionando, em loop — decorativo (hero do Login). */
  incomingSpot?: IncomingSpot;
}

/**
 * Mapa de vagas em grade, inclinado via `transform` (perspective/rotateX/
 * rotateZ — RN aceita esses 3 no array `transform`, diferente do resto da
 * técnica CSS da referência que usa `preserve-3d` e várias camadas de
 * `box-shadow` empilhadas pra simular profundidade; aqui cada veículo é um
 * bloco único com gradiente + 1 sombra, não replicando o degrau de 7 camadas
 * (ver tabela de substitutos do plano do redesign).
 */
export function LotMap3D({ columns, spots, tilt, style, incomingSpot }: LotMap3DProps) {
  const sceneTransform = tilt
    ? [{ perspective: 900 }, { rotateX: `${tilt.rotateXDeg}deg` }, { rotateZ: `${tilt.rotateZDeg}deg` }]
    : [];
  // Medido via onLayout da própria vaga-alvo (em vez de calcular a % na mão)
  // pra não depender de reproduzir o arredondamento do flexWrap/aspectRatio
  // da grade — o carro animado sempre cai exatamente dentro da vaga certa.
  const [targetRect, setTargetRect] = useState<LayoutRectangle | null>(null);

  return (
    <View style={[styles.wrap, style]}>
      <View style={[styles.scene, { transform: sceneTransform }]}>
        <View style={styles.sceneBacking} />
        <View style={[styles.grid, { }]}>
          {spots.map((spot) => (
            <View
              key={spot.key}
              style={[styles.cellOuter, { width: `${100 / columns}%` }]}
              onLayout={
                incomingSpot?.key === spot.key ? (event) => setTargetRect(event.nativeEvent.layout) : undefined
              }
            >
              <SpotCell spot={spot} />
            </View>
          ))}
        </View>

        {incomingSpot && targetRect && <IncomingCar targetRect={targetRect} vehicleType={incomingSpot.vehicleType} />}
      </View>
    </View>
  );
}

/**
 * Carro que entra dirigindo de fora da cena e estaciona na vaga vazia
 * destacada (`cellSelected`), em loop — substitui a foto estática de um
 * pátio parado por algo que de fato ilustra "estacionar": o carro se
 * aproxima em ângulo, endireita ao entrar na vaga, segura estacionado e some
 * suavemente pra recomeçar.
 */
function IncomingCar({ targetRect, vehicleType }: { targetRect: LayoutRectangle; vehicleType?: "car" | "motorcycle" }) {
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(reducedMotion ? 0.6 : 0)).current;

  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(300),
        Animated.timing(progress, { toValue: 0.6, duration: 1900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.delay(1700),
        Animated.timing(progress, { toValue: 1, duration: 650, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.timing(progress, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, progress]);

  // Chega de cima-esquerda, em ângulo (como quem está de olho na vaga e
  // ainda vai alinhar), e só endireita (rotate 0) ao ocupar a vaga de vez.
  const translateX = progress.interpolate({
    inputRange: [0, 0.6, 0.85, 1],
    outputRange: [-targetRect.width * 2.6, 0, 0, 0],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 0.6, 0.85, 1],
    outputRange: [-targetRect.height * 2.2, 0, 0, 0],
  });
  const rotate = progress.interpolate({
    inputRange: [0, 0.6, 1],
    outputRange: ["-26deg", "0deg", "0deg"],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.08, 0.85, 1],
    outputRange: [0, 1, 1, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.incomingCarWrap,
        {
          left: targetRect.x,
          top: targetRect.y,
          width: targetRect.width,
          height: targetRect.height,
          opacity,
          transform: [{ translateX }, { translateY }, { rotate }],
        },
      ]}
    >
      <CarBlock vehicleType={vehicleType} />
    </Animated.View>
  );
}

function SpotCell({ spot }: { spot: LotSpot }) {
  const Wrapper = spot.onPress ? Pressable : View;
  return (
    <Wrapper
      style={[styles.cell, spot.selected && styles.cellSelected]}
      onPress={spot.onPress}
      accessibilityRole={spot.onPress ? "button" : undefined}
      accessibilityLabel={spot.accessibilityLabel}
    >
      {spot.occupied && (spot.isNew ? <PulsingCarBlock vehicleType={spot.vehicleType} /> : <CarBlock vehicleType={spot.vehicleType} />)}
    </Wrapper>
  );
}

function CarBlock({ vehicleType = "car" }: { vehicleType?: "car" | "motorcycle" }) {
  const isMoto = vehicleType === "motorcycle";

  if (isMoto) {
    return (
      <LinearGradient
        colors={[ticketColors.motoAccentStart, ticketColors.motoAccentEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.carBlock, styles.carBlockMoto, styles.carShadow]}
      >
        <View style={styles.motoSeat} />
        <View style={styles.motoWheelFront} />
        <View style={styles.motoWheelRear} />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={["#FFE09A", "#FF8A3D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[styles.carBlock, styles.carShadow]}
    >
      {/* vidros dianteiro/traseiro + teto — leitura de "carro visto de cima" em vez de bloco liso */}
      <View style={styles.carRoof} />
      <View style={styles.carWindshieldFront} />
      <View style={styles.carWindshieldRear} />
      <View style={[styles.carWheel, styles.carWheelFL]} />
      <View style={[styles.carWheel, styles.carWheelFR]} />
      <View style={[styles.carWheel, styles.carWheelRL]} />
      <View style={[styles.carWheel, styles.carWheelRR]} />
    </LinearGradient>
  );
}

function PulsingCarBlock({ vehicleType }: { vehicleType?: "car" | "motorcycle" }) {
  const reducedMotion = useReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.ease), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, pulse]);

  return (
    <View style={styles.pulseWrap}>
      <Animated.View
        style={[
          styles.pulseRing,
          {
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }],
          },
        ]}
      />
      <CarBlock vehicleType={vehicleType} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  incomingCarWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  scene: {
    width: "100%",
    aspectRatio: 7 / 3,
  },
  sceneBacking: {
    ...StyleSheet.absoluteFillObject,
    margin: -12,
    borderRadius: 20,
    backgroundColor: ticketColors.cardAlt,
  },
  grid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cellOuter: {
    padding: 3,
    aspectRatio: 1,
  },
  cell: {
    flex: 1,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#FFFFFF24",
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  cellSelected: {
    borderStyle: "solid",
    borderWidth: 2,
    borderColor: ticketColors.accentAlt,
    backgroundColor: ticketColors.accentMuted,
  },
  carBlock: {
    width: "58%",
    height: "70%",
    borderRadius: 4,
    position: "relative",
    overflow: "hidden",
  },
  carBlockMoto: {
    width: "32%",
  },
  carRoof: {
    position: "absolute",
    top: "22%",
    left: "14%",
    right: "14%",
    bottom: "30%",
    borderRadius: 2,
    backgroundColor: "#00000022",
  },
  carWindshieldFront: {
    position: "absolute",
    top: "8%",
    left: "20%",
    right: "20%",
    height: "14%",
    borderRadius: 1,
    backgroundColor: "#FFFFFF55",
  },
  carWindshieldRear: {
    position: "absolute",
    bottom: "10%",
    left: "22%",
    right: "22%",
    height: "10%",
    borderRadius: 1,
    backgroundColor: "#FFFFFF33",
  },
  carWheel: {
    position: "absolute",
    width: "12%",
    height: "16%",
    borderRadius: 1,
    backgroundColor: "#00000055",
  },
  carWheelFL: { top: "4%", left: "2%" },
  carWheelFR: { top: "4%", right: "2%" },
  carWheelRL: { bottom: "4%", left: "2%" },
  carWheelRR: { bottom: "4%", right: "2%" },
  motoSeat: {
    position: "absolute",
    top: "20%",
    left: "18%",
    right: "18%",
    bottom: "35%",
    borderRadius: 2,
    backgroundColor: "#00000030",
  },
  motoWheelFront: {
    position: "absolute",
    top: "4%",
    left: "28%",
    right: "28%",
    height: "14%",
    borderRadius: 999,
    backgroundColor: "#00000050",
  },
  motoWheelRear: {
    position: "absolute",
    bottom: "4%",
    left: "28%",
    right: "28%",
    height: "14%",
    borderRadius: 999,
    backgroundColor: "#00000050",
  },
  carShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: -2, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 4,
  },
  pulseWrap: {
    width: "58%",
    height: "70%",
    alignItems: "center",
    justifyContent: "center",
  },
  pulseRing: {
    position: "absolute",
    width: "100%",
    height: "100%",
    borderRadius: 4,
    backgroundColor: ticketColors.green,
  },
});
