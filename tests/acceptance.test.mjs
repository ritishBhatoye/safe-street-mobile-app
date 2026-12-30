import { Buffer } from "node:buffer";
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

test("#34 #48 background task requires permission, skips stale GPS and stops on an ended walk", async () => {
  let task,
    active = false,
    id = null,
    granted = false;
  const sent = [];
  const bg = load("services/backgroundWalk.ts", {
    "expo-task-manager": {
      isTaskDefined: () => false,
      isAvailableAsync: async () => true,
      defineTask: (_, callback) => (task = callback),
    },
    "react-native": { Platform: { OS: "android" } },
    "expo-secure-store": {
      getItemAsync: async () => id,
      setItemAsync: async (_, value) => {
        id = value;
      },
      deleteItemAsync: async () => {
        id = null;
      },
    },
    "expo-location": {
      Accuracy: { High: 4 },
      ActivityType: { Fitness: 3 },
      getForegroundPermissionsAsync: async () => ({ granted: true }),
      requestBackgroundPermissionsAsync: async () => ({ granted }),
      getBackgroundPermissionsAsync: async () => ({ granted }),
      hasStartedLocationUpdatesAsync: async () => active,
      startLocationUpdatesAsync: async (_, config) => {
        assert.equal(config.timeInterval, 10000);
        assert.ok(config.foregroundService);
        active = true;
      },
      stopLocationUpdatesAsync: async () => {
        active = false;
      },
    },
    "./walk.service": {
      walkService: {
        updateLastLocation: async (wid, sample) => {
          sent.push([wid, sample.timestamp]);
          return sent.length === 2 ? "ended" : "updated";
        },
      },
    },
  });
  assert.equal(await bg.enableBackgroundWalk("test"), false);
  assert.equal(active, false);
  granted = true;
  assert.equal(await bg.enableBackgroundWalk("test"), true);
  await bg.stopBackgroundWalk("other");
  assert.equal(active, true);
  const now = Date.now();
  await task({
    data: {
      locations: [now, now - 200000, now - 10000].map((timestamp) => ({
        coords: { latitude: 1, longitude: 2 },
        timestamp,
      })),
    },
  });
  assert.deepEqual(sent, [
    ["test", now - 10000],
    ["test", now],
  ]);
  assert.equal(active, false);
  assert.equal(id, null);
});
test("#47 offline reports sync once under the correct account with a stable ID", async () => {
  const memory = new Map();
  let account = "owner";
  const posts = [];
  const service = load("services/reportSync.ts", {
    "@react-native-community/netinfo": { default: { fetch: async () => ({ isConnected: false }) } },
    "expo-crypto": { randomUUID: () => "report-1" },
    "@/lib/sessionStorage": {
      sessionStorage: {
        getItem: async (k) => memory.get(k),
        setItem: async (k, v) => memory.set(k, v),
        removeItem: async (k) => memory.delete(k),
      },
    },
    "@/lib/supabase": {
      supabase: {
        auth: { getSession: async () => ({ data: { session: { user: { id: account } } } }) },
        from: () => ({
          insert: async (row) => {
            posts.push(row);
            return { error: null };
          },
        }),
      },
    },
  });
  assert.equal(
    await service.submitReport("owner", { title: "Test", latitude: 0, longitude: -1 }),
    false,
  );
  account = "other";
  assert.deepEqual(await service.syncReports("owner"), { pending: 1, sent: 0 });
  account = "owner";
  await Promise.all([service.syncReports("owner"), service.syncReports("owner")]);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].location, "POINT(-1 0)");
  assert.equal(posts[0].id, "report-1");
  assert.equal(memory.size, 0);
});
test("#55 #56 migrate legacy sessions and survive interrupted secure writes", async () => {
  const data = new Map();
  let legacy = "hello🌍".repeat(500),
    fail = false;
  const storage = load("lib/sessionStorage.ts", {
    "expo-secure-store": {
      getItemAsync: async (k) => data.get(k) ?? null,
      setItemAsync: async (k, v) => {
        if (fail && k.endsWith(".1")) throw Error("Interrupted");
        assert.ok(Buffer.byteLength(v) < 2048);
        data.set(k, v);
      },
      deleteItemAsync: async (k) => data.delete(k),
    },
    "@react-native-async-storage/async-storage": {
      default: {
        getItem: async () => legacy,
        removeItem: async () => {
          legacy = null;
        },
      },
    },
  }).sessionStorage;
  const original = legacy;
  assert.equal(await storage.getItem("session"), original);
  assert.equal(legacy, null);
  fail = true;
  await assert.rejects(storage.setItem("session", "a".repeat(1300)));
  assert.equal(await storage.getItem("session"), original);
  fail = false;
  await storage.setItem("session", "updated");
  assert.equal(await storage.getItem("session"), "updated");
  await storage.removeItem("session");
  assert.equal(await storage.getItem("session"), null);
});
test("#33 allow a watcher account code and reject incomplete identifiers", () => {
  const valid = {
    destination: "Station",
    estimatedTime: 12,
    watchers: [{ name: "Alex", phone: "08ab184d-5246-4d37-a8d0-a605e38d1879" }],
  };
  assert.ok(walks.isValidSync(valid));
  valid.watchers[0].phone = "08ab184d-5246";
  assert.equal(walks.isValidSync(valid), false);
});
