import { useEffect, useRef } from "react";
import { Animated, Easing, StyleProp, ViewStyle } from "react-native";
import Svg, { Circle, G, Line, Rect } from "react-native-svg";
import { useReducedMotion } from "@/presentation/hooks/useReducedMotion";

interface ParkingTopDownSceneProps {
  style?: StyleProp<ViewStyle>;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Ilustração decorativa (vista aérea de um pátio de estacionamento) usada no
 * hero da tela de login — sem dados reais, mesmo espírito do `DEMO_SPOTS` do
 * AuthScreen: só pra compor a cena, com 1 vaga livre destacada pulsando.
 */
export function ParkingTopDownScene({ style }: ParkingTopDownSceneProps) {
  const reducedMotion = useReducedMotion();
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      pulseAnim.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, pulseAnim]);

  const pulseRadius = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 16] });
  const pulseOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.1] });

  return (
    <Svg viewBox="0 0 600 700" style={style} preserveAspectRatio="xMidYMid slice">
      {/* via central */}
      <Rect x={255} y={0} width={90} height={700} fill="#0F172A59" />
      <Line x1={300} y1={20} x2={300} y2={680} stroke="#FFFFFF38" strokeWidth={3} strokeDasharray="18 18" />

      {/* demarcações esquerda */}
      <G stroke="#FFFFFF47" strokeWidth={2.5}>
        <Line x1={70} y1={130} x2={245} y2={130} />
        <Line x1={70} y1={225} x2={245} y2={225} />
        <Line x1={70} y1={320} x2={245} y2={320} />
        <Line x1={70} y1={415} x2={245} y2={415} />
        <Line x1={70} y1={510} x2={245} y2={510} />
      </G>

      {/* demarcações direita */}
      <G stroke="#FFFFFF47" strokeWidth={2.5}>
        <Line x1={355} y1={130} x2={530} y2={130} />
        <Line x1={355} y1={225} x2={530} y2={225} />
        <Line x1={355} y1={320} x2={530} y2={320} />
        <Line x1={355} y1={415} x2={530} y2={415} />
        <Line x1={355} y1={510} x2={530} y2={510} />
      </G>

      {/* vaga livre destacada */}
      <Rect x={360} y={232} width={165} height={80} rx={12} fill="#10B98138" stroke="#10B981" strokeWidth={2.5} />
      <AnimatedCircle cx={442} cy={272} r={pulseRadius} fill="#10B981" opacity={pulseOpacity} />
      <Circle cx={442} cy={272} r={6} fill="#10B981" />

      {/* carros estacionados */}
      <G transform="translate(95, 148)">
        <Rect width={128} height={58} rx={16} fill="#E2E8F0" />
        <Rect x={26} y={7} width={68} height={44} rx={10} fill="#1E293B" />
        <Rect x={42} y={10} width={38} height={38} rx={6} fill="#CBD5E1" />
      </G>
      <G transform="translate(95, 338)">
        <Rect width={128} height={58} rx={16} fill="#38BDF8" />
        <Rect x={26} y={7} width={68} height={44} rx={10} fill="#0F172A" />
        <Rect x={42} y={10} width={38} height={38} rx={6} fill="#7DD3FC" />
      </G>
      <G transform="translate(375, 148)">
        <Rect width={128} height={58} rx={16} fill="#94A3B8" />
        <Rect x={34} y={7} width={68} height={44} rx={10} fill="#0F172A" />
        <Rect x={48} y={10} width={38} height={38} rx={6} fill="#CBD5E1" />
      </G>
      <G transform="translate(375, 433)">
        <Rect width={128} height={58} rx={16} fill="#F8FAFC" />
        <Rect x={34} y={7} width={68} height={44} rx={10} fill="#1E293B" />
        <Rect x={48} y={10} width={38} height={38} rx={6} fill="#E2E8F0" />
      </G>

      {/* cancela automatizada */}
      <Rect x={235} y={545} width={22} height={22} rx={5} fill="#F59E0B" />
      <Rect x={257} y={553} width={95} height={6} rx={3} fill="#FFFFFF" />
      <Rect x={275} y={553} width={14} height={6} fill="#EF4444" />
      <Rect x={305} y={553} width={14} height={6} fill="#EF4444" />
      <Rect x={335} y={553} width={14} height={6} fill="#EF4444" />
    </Svg>
  );
}
