import { Buffer } from "node:buffer";
import test from "node:test";
import assert from "node:assert/strict";
import configure from "../app.config.js";

const build = (overrides = {}) => {
  const previous = process.env;
  try {
    process.env = {
      EAS_BUILD: "true",
      EAS_BUILD_PROFILE: "production",
      EAS_BUILD_PLATFORM: "android",
      EXPO_PUBLIC_SUPABASE_URL: "https://project.example.org",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test",
      GOOGLE_SERVICES_JSON: "/tmp/example.json",
      EXPO_PUBLIC_SENTRY_DSN: "https://public@example.org/123",
      SENTRY_ORG: "test",
      SENTRY_PROJECT: "safe-street",
      SENTRY_AUTH_TOKEN: "privateTestValue",
      ...overrides,
    };
    return configure({ config: { android: { package: "org.example.app" }, plugins: [] } });
  } finally {
    process.env = previous;
  }
};

test("production worker requires platform settings without serializing the Sentry token", () => {
  assert.throws(() => build({ GOOGLE_SERVICES_JSON: "" }), /GOOGLE_SERVICES_JSON/);
  assert.throws(() => build({ SENTRY_AUTH_TOKEN: "" }), /SENTRY_AUTH_TOKEN/);
  assert.doesNotMatch(JSON.stringify(build()), /privateTestValue/);
  assert.equal(
    build({ EAS_BUILD_PLATFORM: "ios", GOOGLE_SERVICES_JSON: "" }).ios.bundleIdentifier,
    "org.example.app",
  );
});

test("production refuses insecure origins, private keys, sample settings and private DSNs", () => {
  const jwt = (role) =>
    "header." + Buffer.from(JSON.stringify({ role })).toString("base64url") + ".signature";
  for (const key of ["sb_secret_example", jwt("service_role"), "your-anon-key-here"]) {
    assert.throws(() => build({ EXPO_PUBLIC_SUPABASE_ANON_KEY: key }), /publishable/);
  }
  assert.doesNotThrow(() => build({ EXPO_PUBLIC_SUPABASE_ANON_KEY: jwt("anon") }));
  assert.throws(() => build({ EXPO_PUBLIC_SUPABASE_URL: "http://project.example.org" }), /HTTPS/);
  assert.throws(
    () => build({ EXPO_PUBLIC_SENTRY_DSN: "https://user:secret@example.org/1" }),
    /public HTTPS/,
  );
});

test("both native builds include MapLibre without a Maps key", () => {
  for (const platform of ["android", "ios"]) {
    const config = build({ EAS_BUILD_PLATFORM: platform });
    assert.ok(config.plugins.includes("@maplibre/maplibre-react-native"));
    assert.equal(config.android.config?.googleMaps, undefined);
  }
});

test("local release needs Firebase but no Sentry account or cloud worker", () => {
  const config = build({
    SAFE_STREET_LOCAL_APK: "1",
    EAS_BUILD: "",
    EAS_BUILD_PROFILE: "",
    EXPO_PUBLIC_SENTRY_DSN: "",
    SENTRY_AUTH_TOKEN: "",
    SENTRY_ORG: "",
    SENTRY_PROJECT: "",
  });
  assert.equal(config.android.googleServicesFile, "/tmp/example.json");
  assert.doesNotMatch(JSON.stringify(config.plugins), /sentry/);
  assert.throws(
    () =>
      build({
        SAFE_STREET_LOCAL_APK: "1",
        EAS_BUILD: "",
        EAS_BUILD_PROFILE: "",
        GOOGLE_SERVICES_JSON: "",
      }),
    /GOOGLE_SERVICES_JSON/,
  );
});

test("APK preflight separates Firebase client config from private credentials", async () => {
  const { validateFirebase } = (await import("../scripts/build-apk.js")).default;
  const client = {
    project_info: { project_id: "test", project_number: "123" },
    client: [
      {
        client_info: {
          mobilesdk_app_id: "app",
          android_client_info: { package_name: "org.example.app" },
        },
        api_key: [{ current_key: "test" }],
      },
    ],
  };
  assert.doesNotThrow(() => validateFirebase(client, "org.example.app"));
  assert.throws(() => validateFirebase(client, "org.example.other"), /mismatched/);
  assert.throws(
    () => validateFirebase({ ...client, private_key: "secret" }, "org.example.app"),
    /admin/,
  );
});
