import { TextStyle } from "react-native";
import { colors } from "@/presentation/theme/colors";

export const typography: Record<string, TextStyle> = {
  displayLarge: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  body: {
    fontSize: 15,
    fontWeight: "400",
    color: colors.textSecondary,
  },
  caption: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  button: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textPrimary,
  },
};
