import { Text, TextInput } from "react-native";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
} from "@expo-google-fonts/jetbrains-mono";

// Redesign 2026-12 ("Oceânico/Esmeralda/Ardósia"): 3 famílias com papel fixo —
// Plus Jakarta Sans pra títulos/marca, Inter pro corpo, JetBrains Mono pra
// placas/valores/CNPJ/horários (substitui Bricolage Grotesque + IBM Plex Mono
// do redesign escuro anterior — nenhuma tela referenciava essas duas fontes
// diretamente, só via titleFont()/monoFont(), então a troca é só aqui).
export const TITLE_FONT_WEIGHTS = {
  medium: "PlusJakartaSans_500Medium",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
} as const;

export const BODY_FONT_WEIGHTS = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

export const MONO_FONT_WEIGHTS = {
  regular: "JetBrainsMono_400Regular",
  medium: "JetBrainsMono_500Medium",
  semibold: "JetBrainsMono_600SemiBold",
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
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
  });
}
