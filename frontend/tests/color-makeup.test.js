import test from "node:test";
import assert from "node:assert/strict";
import { makeupShades, products, recommendedLook } from "../src/utils/color-makeup.js";
import { normalizeLook } from "../src/utils/look-settings.js";
const match = (season, light = 60, tone = 1) => makeupShades({ style: { season, tone }, light });
test("all four seasons produce distinct, studio-compatible trios", () => {
  const sets = new Set();
  for (const season of ["summer", "spring", "winter", "autumn"]) {
    const shades = match(season);
    const look = normalizeLook(recommendedLook(shades));
    sets.add(look.lipColor);
    for (const product of products) {
      assert.equal(look[product + "Enabled"], true);
      assert.equal(look[product + "Color"], shades[product][0].hex);
      assert.equal(new Set(shades[product].map((s) => s.hex)).size, 3);
      for (const shade of shades[product]) assert.match(shade.hex, /^#[0-9a-f]{6}$/);
    }
  }
  assert.equal(sets.size, 4);
});
test("suggestions vary by lightness and neutral undertone", () => {
  assert.notDeepEqual(match("summer", 40), match("summer", 75));
  assert.notDeepEqual(match("summer", 60, 2), match("summer", 60, 1));
});
