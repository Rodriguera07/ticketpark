import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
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

interface LotMap3DProps {
  columns: number;
  spots: LotSpot[];
  /** `null`/"flat" = vista "Planta" (sem inclinação 3D). */
  tilt: LotTilt | null;
  style?: StyleProp<ViewStyle>;
}

/**
 * Mapa de vagas em grade, inclinado via `transform` (perspective/rotateX/
 * rotateZ — RN aceita esses 3 no array `transform`, diferente do resto da
 * técnica CSS da referência que usa `preserve-3d` e várias camadas de
 * `box-shadow` empilhadas pra simular profundidade; aqui cada veículo é um
 * bloco único com gradiente + 1 sombra, não replicando o degrau de 7 camadas
 * (ver tabela de substitutos do plano do redesign).
 */
export function LotMap3D({ columns, spots, tilt, style }: LotMap3DProps) {
  const sceneTransform = tilt
    ? [{ perspective: 900 }, { rotateX: `${tilt.rotateXDeg}deg` }, { rotateZ: `${tilt.rotateZDeg}deg` }]
    : [];

  return (
    <View style={[styles.wrap, style]}>
      <View style={[styles.scene, { transform: sceneTransform }]}>
        <View style={styles.sceneBacking} />
        <View style={[styles.grid, { }]}>
          {spots.map((spot) => (
            <View key={spot.key} style={[styles.cellOuter, { width: `${100 / columns}%` }]}>
              <SpotCell spot={spot} />
            </View>
          ))}
        </View>
      </View>
    </View>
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
  return (
    <LinearGradient
      colors={isMoto ? [ticketColors.motoAccentStart, ticketColors.motoAccentEnd] : ["#FFE09A", "#FF8A3D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.carBlock, isMoto && styles.carBlockMoto, styles.carShadow]}
    />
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
  },
  carBlockMoto: {
    width: "32%",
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
