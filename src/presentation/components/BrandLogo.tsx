import { Image, ImageStyle, StyleProp } from "react-native";

interface BrandLogoProps {
  size: number;
  style?: StyleProp<ImageStyle>;
}

/**
 * Ícone oficial da marca (badge "P" em formato de ticket) — usado no lugar do
 * antigo badge desenhado em código (View + letra "P") nos cabeçalhos do app,
 * pra bater com o ícone real usado no ícone do app/loja.
 */
export function BrandLogo({ size, style }: BrandLogoProps) {
  return (
    <Image
      source={require("../../../assets/brand-icon.png")}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
    />
  );
}
