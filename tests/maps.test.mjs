import { test } from "node:test";
import assert from "node:assert/strict";
import { point, ring, bounds } from "../src/utils/mapGeometry.ts";
test("map points and camera bounds preserve longitude first and zero values", () => {
  const center = { latitude: 51.5, longitude: 0 };
  assert.deepEqual(point(center), [0, 51.5]);
  assert.deepEqual(bounds({ ...center, latitudeDelta: 1, longitudeDelta: 2 }), [-1, 51, 1, 52]);
});
test("500m hotspots use closed metre-based rings in both hemispheres", () => {
  for (const latitude of [0, 52, -42]) {
    const p = ring({ latitude, longitude: 0 }, 500);
    assert.deepEqual(p[0], p.at(-1));
    for (const [x, y] of p) {
      const d = Math.hypot(
        (latitude - y) * 111195,
        x * 111195 * Math.cos((latitude * Math.PI) / 180),
      );
      assert.ok(Math.abs(d - 500) < 0.1);
    }
  }
});
