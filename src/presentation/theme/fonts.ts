import { Text, TextInput } from "react-native";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import {
  BricolageGrotesque_500Medium,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from "@expo-google-fonts/bricolage-grotesque";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { IBMPlexMono_400Regular, IBMPlexMono_500Medium, IBMPlexMono_600SemiBold } from "@expo-google-fonts/ibm-plex-mono";

// Redesign 2026-12 ("Painel Noturno 3D"): 3 famílias com papel fixo —
// Bricolage Grotesque pra títulos/números grandes, Inter pro corpo, IBM Plex
// Mono pra placas/horários/valores/rótulos em caixa alta. Plus Jakarta Sans
// (tema anterior) continua carregada só até a última tela ser migrada —
// remover a dependência fica pra depois que nenhuma tela mais usar `fontFamily()`
// bruto (ver comentário em `fontFamily` abaixo).
export const TITLE_FONT_WEIGHTS = {
  medium: "BricolageGrotesque_500Medium",
  bold: "BricolageGrotesque_700Bold",
  extrabold: "BricolageGrotesque_800ExtraBold",
} as const;

export const BODY_FONT_WEIGHTS = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

export const MONO_FONT_WEIGHTS = {
  regular: "IBMPlexMono_400Regular",
  medium: "IBMPlexMono_500Medium",
  semibold: "IBMPlexMono_600SemiBold",
} as const;

// Tema anterior — mantido só como fallback de `fontFamily()` (ver abaixo).
const LEGACY_FONT_WEIGHTS = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
} as const;

export type TitleFontWeightKey = keyof typeof TITLE_FONT_WEIGHTS;
export type BodyFontWeightKey = keyof typeof BODY_FONT_WEIGHTS;
export type MonoFontWeightKey = keyof typeof MONO_FONT_WEIGHTS;

// RN não escolhe o arquivo de peso certo de uma fonte customizada sozinho
// (diferente de `font-weight` no CSS) — cada peso precisa do fontFamily exato.
export function titleFont(weight: TitleFontWeightKey = "bold"): string {
  return TITLE_FONT_WEIGHTS[weight];
}

export function bodyFont(weight: BodyFontWeightKey = "regular"): string {
  return BODY_FONT_WEIGHTS[weight];
}

export function monoFont(weight: MonoFontWeightKey = "regular"): string {
  return MONO_FONT_WEIGHTS[weight];
}

type LegacyWeightKey = keyof typeof LEGACY_FONT_WEIGHTS;

/**
 * @deprecated Era o único helper de fonte do tema anterior (Plus Jakarta
 * Sans). Telas ainda não migradas pro redesign continuam chamando isso —
 * mantido como alias de `bodyFont()`'s mapping original (Plus Jakarta Sans)
 * pra não quebrar nada antes da migração tela-a-tela. Cada fase do redesign
 * troca as chamadas de `fontFamily()` da tela por `titleFont`/`bodyFont`/
 * `monoFont` conforme o papel do texto.
 */
export function fontFamily(weight: LegacyWeightKey = "regular"): string {
  return LEGACY_FONT_WEIGHTS[weight];
}

// Fallback global: telas que ainda não foram migradas explicitamente pra
// fontFamily (ver reskin tela-a-tela) continuavam usando fontWeight, que é
// ignorado por fontes customizadas — sem isso, ficariam na fonte padrão do
// sistema, quebrando a consistência visual com o resto do app.
type DefaultPropsHolder = { defaultProps?: { style?: unknown } };
function applyDefaultFontFamily(component: DefaultPropsHolder) {
  component.defaultProps = component.defaultProps ?? {};
  component.defaultProps.style = [{ fontFamily: BODY_FONT_WEIGHTS.regular }, component.defaultProps.style];
}
applyDefaultFontFamily(Text as unknown as DefaultPropsHolder);
applyDefaultFontFamily(TextInput as unknown as DefaultPropsHolder);

export function useAppFonts() {
  return useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
  });
}
