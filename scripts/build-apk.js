#!/usr/bin/env node
/* global __dirname */
// Local Android device testing only. No cloud fallback.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");
const { randomBytes, createHash } = require("node:crypto");
const root = path.resolve(__dirname, "..");
const join = path.join;

function validateFirebase(data, packageName) {
  if (!data || data.private_key || data.type === "service_account")
    throw Error("Use Android google-services.json only. Never include an admin key.");
  const client = data.client?.find(
    (c) => c.client_info?.android_client_info?.package_name === packageName,
  );
  if (
    !data.project_info?.project_id ||
    !data.project_info.project_number ||
    !client?.client_info?.mobilesdk_app_id ||
    !client.api_key?.[0]?.current_key
  )
    throw Error("Firebase Android client missing or mismatched. Expected " + packageName);
}
module.exports = { validateFirebase };

function run(command, args, cwd = root, extra = {}) {
  const r = spawnSync(command, args, { cwd, stdio: "inherit", env: { ...process.env, ...extra } });
  if (r.error || r.status !== 0)
    throw Error(path.basename(command) + " failed. Check the output above.");
}

function main() {
  process.chdir(root);
  const env = process.env;
  for (const file of [".env.production.local", ".env.local", ".env.production", ".env"]) {
    if (fs.existsSync(file)) process.loadEnvFile(file);
  }
  if (env.EAS_BUILD === "true") throw Error("Use a local terminal only.");
  Object.assign(env, {
    SAFE_STREET_LOCAL_APK: "1",
    NODE_ENV: "production",
    EXPO_NO_TELEMETRY: "1",
    EXPO_NO_DOTENV: "1",
    EXPO_PUBLIC_SENTRY_DSN: "",
    SENTRY_DISABLE_AUTO_UPLOAD: "true",
    CMAKE_BUILD_PARALLEL_LEVEL: "1",
  });
  delete env.SENTRY_AUTH_TOKEN;
  const problems = [];
  const config = require("../app.json").expo;
  try {
    require("../app.config.js")({ config });
  } catch (e) {
    problems.push(e.message);
  }
  if (env.GOOGLE_SERVICES_JSON) {
    env.GOOGLE_SERVICES_JSON = path.resolve(env.GOOGLE_SERVICES_JSON);
    try {
      const data = JSON.parse(fs.readFileSync(env.GOOGLE_SERVICES_JSON, "utf8"));
      validateFirebase(data, config.android.package);
    } catch (e) {
      problems.push(
        e instanceof SyntaxError || e.code ? "Could not read Firebase Android JSON" : e.message,
      );
    }
  }
  if (process.platform === "darwin") {
    const home = spawnSync("/usr/libexec/java_home", ["-F", "-v", "21"], { encoding: "utf8" });
    if (home.status === 0) {
      env.JAVA_HOME = home.stdout.trim();
      env.PATH = join(env.JAVA_HOME, "bin") + path.delimiter + env.PATH;
    }
  }
  const sdk =
    env.ANDROID_HOME ||
    env.ANDROID_SDK_ROOT ||
    join(os.homedir(), process.platform === "darwin" ? "Library/Android/sdk" : "Android/Sdk");
  env.ANDROID_HOME = sdk;
  const signer = join(sdk, "build-tools/37.0.0/apksigner");
  for (const part of [
    "platforms/android-37/android.jar",
    "build-tools/37.0.0/apksigner",
    "ndk/27.1.12297006/source.properties",
    "cmake/3.30.5/bin/cmake",
    "platform-tools/adb",
  ]) {
    if (!fs.existsSync(join(sdk, part))) problems.push("Missing Android SDK component: " + part);
  }
  for (const tool of ["javac", "keytool"]) {
    const check = spawnSync(tool, [tool === "javac" ? "-version" : "-help"], { encoding: "utf8" });
    if (check.status !== 0) problems.push("Missing JDK tool: " + tool);
  }
  if (problems.length) throw Error(problems.join("\n"));
  console.log(
    "Local prerequisites found. Push credentials and delivery still require device testing.",
  );
  if (process.argv.includes("--check")) return;

  // Keep signing material outside the project. Only the final, re-signed APK is for installation.
  const dir = join(os.homedir(), ".safe-street-test");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
  const store = join(dir, "test.p12"),
    pass = join(dir, "test.pass");
  if (!fs.existsSync(pass) && !fs.existsSync(store))
    fs.writeFileSync(pass, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
  if (!fs.existsSync(pass)) throw Error("Restore the local test signing password from backup.");
  if (!fs.existsSync(store))
    run("keytool", [
      "-genkeypair",
      "-keystore",
      store,
      "-storetype",
      "PKCS12",
      "-storepass:file",
      pass,
      "-alias",
      "safe-street-test",
      "-keyalg",
      "RSA",
      "-keysize",
      "3072",
      "-validity",
      "3650",
      "-dname",
      "CN=Safe Street Local Test",
    ]);
  const native = join(root, "android");
  const tag = join(native, ".safe-street-generated");
  if (fs.existsSync(native) && !fs.existsSync(tag))
    throw Error(
      "Existing android folder protected. Use a fresh checkout or back up and move that folder first.",
    );
  run(process.execPath, [
    require.resolve("expo/bin/cli"),
    "prebuild",
    "--platform",
    "android",
    "--no-install",
  ]);
  fs.writeFileSync(tag, "Generated for local testing\n");
  run(
    "./gradlew",
    [
      ":app:assembleRelease",
      "--no-daemon",
      "--no-parallel",
      "--max-workers=1",
      "-PreactNativeArchitectures=arm64-v8a",
      "-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=512m",
    ],
    native,
  );
  const source = join(native, "app/build/outputs/apk/release/app-release.apk");
  const out = join(root, "dist");
  fs.mkdirSync(out, { recursive: true });
  const candidate = join(out, "checking-" + process.pid + ".apk");
  const target = join(out, "SafeStreet-arm64-test.apk");
  run(signer, [
    "sign",
    "--ks",
    store,
    "--ks-pass",
    "file:" + pass,
    "--ks-key-alias",
    "safe-street-test",
    "--v4-signing-enabled",
    "false",
    "--out",
    candidate,
    source,
  ]);
  run(signer, ["verify", "--verbose", "--print-certs", candidate]);
  fs.renameSync(candidate, target);
  console.log(
    target,
    "SHA-256",
    createHash("sha256").update(fs.readFileSync(target)).digest("hex"),
  );
}
if (require.main === module || /create-apk\.ts$/.test(process.argv[1] || "")) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
