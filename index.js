// react-native-gesture-handler precisa ser importado antes de qualquer outra
// coisa no entry point. Sem isso, o touch handling do Android fica instável
// em builds standalone/release (funciona no Expo Go, que já faz esse import
// por conta própria, mas não em APK assinado/Play Console) — sintoma:
// toques fantasmas/repetidos nos campos de e-mail e senha da tela de login.
import "react-native-gesture-handler";
import "expo-router/entry";
