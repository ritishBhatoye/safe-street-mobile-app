import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { emergencyContactValidationSchema as contacts } from "../src/utils/emergencyContactValidation.ts";
import { walkValidationSchema as walks } from "../src/utils/walkValidation.ts";
import { elapsedMinutes } from "../src/utils/walkDuration.ts";
import { parseIncidentLocation } from "../src/utils/incidentLocation.ts";

// Run real app modules with native boundaries replaced by deterministic test doubles.
function load(file, stubs) {
  const source = readFileSync(new URL("../src/" + file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  const resolve = createRequire(import.meta.url);
  new Function("exports", "require", outputText)(exports, (name) => stubs[name] ?? resolve(name));
  return exports;
}

test("#42 reject punctuation and misplaced plus signs, accept formatted UK numbers", () => {
  const valid = { name: "Chris", phone: "+44 (7700) 900-123" };
  assert.equal(contacts.isValidSync(valid), true);
  for (const phone of ["----------", "++447700900123", "123456789+0", " 123 ", "1234567890123456"])
    assert.equal(contacts.isValidSync({ ...valid, phone }), false);
  assert.equal(contacts.isValidSync({ ...valid, name: "   " }), false);
});
test("#33 #51 reject blank destinations, fractional minutes and duplicate watchers", () => {
  const valid = {
    destination: "Library",
    estimatedTime: "30",
    watchers: [{ name: "Pat", phone: "pat@example.org" }],
  };
  assert.ok(walks.isValidSync(valid));
  for (const change of [
    { destination: "   " },
    { estimatedTime: "5.5" },
    { estimatedTime: 481 },
    { watchers: [...valid.watchers, { name: "Pat", phone: "PAT@example.org" }] },
  ])
    assert.equal(walks.isValidSync({ ...valid, ...change }), false);
});
test("#36 completed walk durations stop at completion and missing data is not invented", () => {
  const finished = {
    status: "completed",
    started_at: "2026-11-01T10:00:00Z",
    completed_at: "2026-11-01T10:26:00Z",
  };
  assert.equal(elapsedMinutes(finished), 26);
  assert.equal(elapsedMinutes({ ...finished, completed_at: null }), null);
  assert.equal(
    elapsedMinutes({ ...finished, status: "active" }, Date.parse(finished.completed_at) + 60000),
    27,
  );
});
test("#15 #49 refresh on focus and once after background, remove listener on blur", () => {
  let count = 0,
    focus,
    change;
  const { useScreenRefresh } = load("hooks/useScreenRefresh.ts", {
    react: { useCallback: (fn) => fn },
    "expo-router": {
      useFocusEffect: (fn) => {
        focus = fn;
      },
    },
    "react-native": {
      AppState: {
        currentState: "active",
        addEventListener(_, fn) {
          change = fn;
          return {
            remove() {
              change = null;
            },
          };
        },
      },
    },
  });
  useScreenRefresh(() => count++);
  const blur = focus();
  change("inactive");
  change("active");
  assert.equal(count, 1);
  change("background");
  change("active");
  change("active");
  assert.equal(count, 2);
  blur();
  assert.equal(change, null);
  focus()();
  assert.equal(count, 3);
});
test("#28 #39 use only recent active reports, update hotspot counts and bound scores", async () => {
  let reports = [];
  const { homeService } = load("services/home.service.ts", {
    "@/lib/supabase": { supabase: { rpc: async () => ({ data: reports }) } },
    "@/utils/incidentLocation": { parseIncidentLocation },
    "expo-location": { reverseGeocodeAsync: async () => [] },
  });
  const base = {
    status: "active",
    location: "POINT(0 0)",
    severity: "critical",
    created_at: new Date().toISOString(),
  };
  reports = [
    { ...base, status: "resolved" },
    { ...base, created_at: "2001-01-01" },
    { ...base, location: null },
  ];
  assert.equal(await homeService.getSafetyScore(0, 0), null);
  reports.push(base);
  assert.equal((await homeService.getSafetyScore(0, 0)).score, 85);
  assert.deepEqual(await homeService.getHotspots(0, 0), []);
  reports.push(base, base);
  assert.equal((await homeService.getHotspots(0, 0))[0].incident_count, 3);
  reports.push(...Array(10).fill(base));
  assert.equal((await homeService.getSafetyScore(0, 0)).score, 0);
});
test("#44 #45 deliver cold and warm taps once, refuse cross-account push registration", async () => {
  let listener,
    removed = false;
  const response = (id) => ({
    notification: { request: { identifier: id, content: { data: { walkId: id } } } },
  });
  const { notificationService } = load("services/notification.service.ts", {
    "expo-constants": {},
    "expo-device": {},
    "react-native": {},
    "@/lib/supabase": {
      supabase: { auth: { getUser: async () => ({ data: { user: { id: "new" } } }) } },
    },
    "expo-notifications": {
      setNotificationHandler() {},
      addNotificationResponseReceivedListener(fn) {
        listener = fn;
        return {
          remove() {
            removed = true;
          },
        };
      },
      getLastNotificationResponse: () => response("cold"),
      clearLastNotificationResponse() {},
    },
  });
  const received = [];
  const cleanup = notificationService.setupNotificationListeners((data) =>
    received.push(data.walkId),
  );
  listener(response("cold"));
  listener(response("warm"));
  cleanup();
  assert.deepEqual(received, ["cold", "warm"]);
  assert.ok(removed);
  await assert.rejects(notificationService.savePushToken("test", "old"), /Sign in/);
});

test("#29 #51 report validation accepts zero coordinates and rejects invalid titles or points", () => {
  const { incidentValidationSchema } = load("utils/incidentValidation.ts", {
    "@/constants/incidents": load("constants/incidents.ts", {}),
  });
  const report = {
    type: "harassment",
    severity: "danger",
    title: "Test incident",
    latitude: 0,
    longitude: 0,
  };
  assert.ok(incidentValidationSchema.isValidSync(report));
  for (const invalid of [
    { title: "    " },
    { longitude: 181 },
    { latitude: -91 },
    { type: "invented" },
  ])
    assert.equal(incidentValidationSchema.isValidSync({ ...report, ...invalid }), false);
});
