import { Buffer } from "node:buffer";
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseIncidentLocation } from "../src/utils/incidentLocation.ts";

test("reads geographical coordinates from GeoJSON and WKT without swapping latitude/longitude", () => {
  const expected = { longitude: -1.9, latitude: 52.48 };
  assert.deepEqual(parseIncidentLocation({ coordinates: [-1.9, 52.48] }), expected);
  assert.deepEqual(parseIncidentLocation("SRID=4326;POINT(-1.9 52.48)"), expected);
  assert.deepEqual(parseIncidentLocation("POINT(0 0)"), { longitude: 0, latitude: 0 });
});

test("reads PostGIS little-endian EWKB with an SRID", () => {
  const bytes = Buffer.alloc(25);
  bytes.writeUInt8(1, 0);
  bytes.writeUInt32LE(0x20000001, 1);
  bytes.writeUInt32LE(4326, 5);
  bytes.writeDoubleLE(-1.9, 9);
  bytes.writeDoubleLE(52.48, 17);
  assert.deepEqual(parseIncidentLocation(bytes.toString("hex")), {
    longitude: -1.9,
    latitude: 52.48,
  });
});
test("rejects invalid or out-of-range points instead of showing fabricated map positions", () => {
  for (const value of [
    null,
    "invalid",
    { coordinates: [NaN, 3] },
    "POINT(181 0)",
    "POINT(1 91)",
    "01",
  ]) {
    assert.equal(parseIncidentLocation(value), null);
  }
});
