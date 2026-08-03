import { Text, TextInput } from "react-native";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";

export const FONT_WEIGHTS = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
} as const;

export type FontWeightKey = keyof typeof FONT_WEIGHTS;

// RN não escolhe o arquivo de peso certo de uma fonte customizada sozinho
// (diferente de `font-weight` no CSS) — cada peso precisa do fontFamily exato.
export function fontFamily(weight: FontWeightKey = "regular"): string {
  return FONT_WEIGHTS[weight];
}

// Fallback global: telas que ainda não foram migradas explicitamente pra
// fontFamily (ver reskin tela-a-tela) continuavam usando fontWeight, que é
// ignorado por fontes customizadas — sem isso, ficariam na fonte padrão do
// sistema, quebrando a consistência visual com o resto do app.
type DefaultPropsHolder = { defaultProps?: { style?: unknown } };
function applyDefaultFontFamily(component: DefaultPropsHolder) {
  component.defaultProps = component.defaultProps ?? {};
  component.defaultProps.style = [{ fontFamily: FONT_WEIGHTS.regular }, component.defaultProps.style];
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
  });
}
