#!/usr/bin/env node
// Use the configured EAS project and its Android signing credentials.
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const result = spawnSync("eas", ["build", "--platform", "android", "--profile", "preview"], {
  cwd: path.resolve(__dirname, ".."),
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (result.error) console.error("Install the EAS CLI and sign in before building the APK.");
process.exitCode = result.status ?? 1;
