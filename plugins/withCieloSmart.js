const { withAndroidManifest, withProjectBuildGradle, AndroidConfig } = require("@expo/config-plugins");

const CIELO_SDK_MAVEN_DIR = "vendor/cielo-sdk-maven";

/**
 * Registra o repositório Maven local (vendor/cielo-sdk-maven, cópia do SDK oficial
 * `com.cielo.lio:order-manager` baixado do portal da Cielo — não está publicado em nenhum
 * repositório público) no allprojects do build.gradle raiz, senão o Gradle não acha a
 * dependência declarada em modules/cielo-smart-printer/android/build.gradle.
 */
function withCieloSmartMavenRepo(config) {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language !== "groovy") return config;
    if (config.modResults.contents.includes(CIELO_SDK_MAVEN_DIR)) return config;

    config.modResults.contents = config.modResults.contents.replace(
      /allprojects\s*{\s*repositories\s*{/,
      (match) => `${match}\n    maven { url "$rootDir/../${CIELO_SDK_MAVEN_DIR}" }`
    );

    return config;
  });
}

/**
 * Adds the AndroidManifest meta-data required by Cielo Store to distribute
 * the app to Cielo Smart terminals (L300, N950, DX8000, L400) via the SDK
 * nativo oficial (cielo.lio:order-manager) — cs_integration_type
 * "sdk-2.5.5" substitui o antigo "uri" (deep-link lio://), que a Cielo
 * reprovou na certificação por falta de confirmação real de
 * sucesso/erro na impressão. Sem essa tag a Cielo Store compatibility
 * check marca os terminais como incompatíveis mesmo assim.
 * https://developercielo.github.io/manual/lio-local
 *
 * Mantém o "lio" scheme em <queries> só por segurança/compatibilidade — nem
 * impressão nem pagamento usam mais o deep-link lio:// em produção (ambos
 * migraram pro SDK nativo, ver CieloSmartTerminalService.ts).
 */
function withCieloSmart(config) {
  config = withCieloSmartMavenRepo(config);

  return withAndroidManifest(config, (config) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      mainApplication,
      "cs_integration_type",
      "sdk-2.5.5"
    );

    const manifest = config.modResults.manifest;
    if (!manifest.queries) manifest.queries = [{}];
    const queries = manifest.queries[0];
    if (!queries.intent) queries.intent = [];
    const hasLioQuery = queries.intent.some((intent) =>
      intent.data?.some((data) => data.$?.["android:scheme"] === "lio")
    );
    if (!hasLioQuery) {
      queries.intent.push({
        action: [{ $: { "android:name": "android.intent.action.VIEW" } }],
        data: [{ $: { "android:scheme": "lio" } }],
      });
    }

    return config;
  });
}

module.exports = withCieloSmart;
