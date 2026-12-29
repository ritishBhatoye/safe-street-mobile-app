module.exports = ({ config }) => {
  const maps = process.env.EXPO_PUBLIC_ANDROID_MAPS_KEY;
  const sentry = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (process.env.EAS_BUILD_PROFILE === "production") {
    const required = [
      "EXPO_PUBLIC_SUPABASE_URL",
      "EXPO_PUBLIC_SUPABASE_ANON_KEY",
      "EXPO_PUBLIC_SENTRY_DSN",
      "SENTRY_ORG",
      "SENTRY_PROJECT",
    ];
    if (process.env.EAS_BUILD_PLATFORM === "android") required.push("EXPO_PUBLIC_ANDROID_MAPS_KEY");
    // Secret EAS variables are only available on the remote build worker.
    if (process.env.EAS_BUILD === "true") {
      required.push("SENTRY_AUTH_TOKEN");
      if (process.env.EAS_BUILD_PLATFORM === "android") required.push("GOOGLE_SERVICES_JSON");
    }
    const missing = required.filter((key) => !process.env[key]?.trim());
    if (missing.length) throw new Error("Missing release configuration: " + missing.join(", "));
    const url = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL);
    const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY.trim();
    if (
      url.protocol !== "https:" ||
      url.hostname === "your-project.supabase.co" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/"
    )
      throw new Error("Provide the HTTPS Supabase project origin");
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
      let role;
      try {
        role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role;
      } catch {
        // Fail closed without printing credentials in build logs.
      }
      if (role !== "anon" || key.split(".").length !== 3)
        throw new Error("Use only a Supabase publishable or anon key in mobile builds");
    }
    const endpoint = new URL(sentry);
    if (
      endpoint.protocol !== "https:" ||
      !endpoint.username ||
      endpoint.password ||
      !/\/\d+$/.test(endpoint.pathname)
    )
      throw new Error("Provide the public HTTPS Sentry DSN");
  }
  return {
    ...config,
    ios: {
      ...config.ios,
      bundleIdentifier: process.env.IOS_BUNDLE_IDENTIFIER || config.android.package,
    },
    android: {
      ...config.android,
      blockedPermissions: [
        "android.permission.RECORD_AUDIO",
        "android.permission.WRITE_EXTERNAL_STORAGE",
      ],
      ...(maps ? { config: { googleMaps: { apiKey: maps } } } : {}),
      ...(process.env.GOOGLE_SERVICES_JSON
        ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
        : {}),
    },
    plugins: [
      ...config.plugins,
      [
        "expo-image-picker",
        {
          photosPermission: "Choose a profile picture for Safe Street.",
          cameraPermission: "Take a profile picture for Safe Street.",
          microphonePermission: false,
        },
      ],
      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "Show nearby reports and share your position with selected walk watchers.",
          locationAlwaysAndWhenInUsePermission:
            "During a walk you start, Safe Street shares your location with selected watchers and checks for stops and route deviations even when your screen is locked.",
          isIosBackgroundLocationEnabled: true,
          isAndroidBackgroundLocationEnabled: true,
          isAndroidForegroundServiceEnabled: true,
        },
      ],
      ...(sentry
        ? [
            [
              "@sentry/react-native/expo",
              { organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT },
            ],
          ]
        : []),
    ],
  };
};
