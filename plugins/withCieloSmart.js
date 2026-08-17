const { withAndroidManifest, AndroidConfig } = require("@expo/config-plugins");

/**
 * Adds the AndroidManifest meta-data required by Cielo Store to distribute
 * the app to Cielo Smart terminals (L300, N950, DX8000, L400) via the
 * deep-link ("uri") integration type. Without this tag the Cielo Store
 * compatibility check marks those terminals as incompatible even though the
 * app itself doesn't need any other change to run on them.
 * https://developercielo.github.io/manual/lio-local
 */
function withCieloSmart(config) {
  return withAndroidManifest(config, (config) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      mainApplication,
      "cs_integration_type",
      "uri"
    );
    return config;
  });
}

module.exports = withCieloSmart;
