import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Easing, StyleSheet, Text } from "react-native";
import { BrandLogo } from "@/presentation/components/BrandLogo";
import { PageBackground } from "@/presentation/components/PageBackground";
import { cardShadow, ticketColors } from "@/presentation/theme/ticketPalette";

interface AppLoadingScreenProps {
  label?: string;
}

/**
 * Tela cheia usada nos momentos em que o app ainda não tem nada pra mostrar
 * (fontes carregando, sessão/trial resolvendo, redirect pendente entre rotas
 * protegidas — login, logout, etc), renderizada como overlay por cima do
 * conteúdo anterior (ver app/_layout.tsx) em vez de substituí-lo. Antes era
 * só um ActivityIndicator solto num fundo chapado (sem nem a marca aparecer,
 * já que BrandLogo é uma <Image> que depende de um fetch à parte do bundle
 * principal e não tinha onde se apoiar visualmente enquanto carregava).
 * Reusa o mesmo gradiente de fundo (PageBackground) do resto do app e dá à
 * marca um cartão fixo + pulso sutil, pra sempre ter algo na tela mesmo antes
 * da imagem terminar de carregar.
 *
 * IMPORTANTE: o fundo (PageBackground) fica FORA da animação de entrada e
 * nunca anima opacidade — só o conteúdo (cartão/spinner/texto) entra com
 * fade. Antes a tela INTEIRA (fundo incluso) nascia com opacity:0 e animava
 * até 1; como isso é um overlay por cima da tela anterior (não uma troca de
 * árvore), esses ~280ms de fade deixavam o fundo semi-transparente — a tela
 * de baixo (ex: o painel, ainda montado atrás) ficava visível "fantasma"
 * por trás do cartão de loading, lido pelo usuário como a tela piscando.
 */
export function AppLoadingScreen({ label = "Carregando..." }: AppLoadingScreenProps) {
  const pulse = useRef(new Animated.Value(0)).current;
  const entrance = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [entrance]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] });
  const logoOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  return (
    <PageBackground style={styles.fill}>
      <Animated.View style={[styles.contentGroup, { opacity: entrance }]}>
        <Animated.View style={[styles.logoCard, { transform: [{ scale }], opacity: logoOpacity }]}>
          <BrandLogo size={40} />
        </Animated.View>
        <ActivityIndicator size="small" color={ticketColors.accent} style={styles.spinner} />
        {label ? <Text style={styles.label}>{label}</Text> : null}
      </Animated.View>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  fill: {
    alignItems: "center",
    justifyContent: "center",
  },
  contentGroup: {
    alignItems: "center",
    gap: 18,
  },
  logoCard: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ticketColors.card,
    ...cardShadow,
  },
  spinner: {
    opacity: 0.9,
  },
  label: {
    fontSize: 13,
    color: ticketColors.textMuted,
    letterSpacing: 0.3,
  },
});
