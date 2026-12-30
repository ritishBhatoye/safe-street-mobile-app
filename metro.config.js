const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withNativeWind } = require("nativewind/metro");

const config = process.env.EXPO_PUBLIC_SENTRY_DSN
  ? getSentryExpoConfig(__dirname)
  : require("expo/metro-config").getDefaultConfig(__dirname);

// Use local recovery by default. Remote monitoring requires separate configuration.
if (process.env.EXPO_PUBLIC_SENTRY_DSN) {
  const original = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    if (name === "../lib/localMonitoring") {
      return { type: "sourceFile", filePath: require.resolve("./src/lib/monitoring.ts") };
    }
    return (original ?? context.resolveRequest)(context, name, platform);
  };
}
if (process.env.SAFE_STREET_LOCAL_APK === "1") config.maxWorkers = 1;
module.exports = withNativeWind(config, { input: "./src/global.css" });
