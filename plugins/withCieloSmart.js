const { withAndroidManifest, AndroidConfig } = require("@expo/config-plugins");

/**
 * Adds the AndroidManifest meta-data required by Cielo Store to distribute
 * the app to Cielo Smart terminals (L300, N950, DX8000, L400) via the
 * deep-link ("uri") integration type. Without this tag the Cielo Store
 * compatibility check marks those terminals as incompatible even though the
 * app itself doesn't need any other change to run on them.
 * https://developercielo.github.io/manual/lio-local
 *
 * Also declares the "lio" scheme under <queries> — required on Android 11+
 * (package visibility) for Linking.canOpenURL/openURL("lio://...") to see
 * the LIO app that owns that scheme on the terminal. Without this, the
 * printer/payment deep links (CieloSmartTerminalService.ts) silently look
 * unavailable even when the app is running on a real Cielo Smart terminal.
 */
function withCieloSmart(config) {
  return withAndroidManifest(config, (config) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      mainApplication,
      "cs_integration_type",
      "uri"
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
