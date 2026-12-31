import test from "node:test";
import assert from "node:assert/strict";
import { lab, readPortrait, paletteFor, suggestSeason, checkLighting } from "../src/utils/color-analysis.js";

test("D65 sRGB reference values", () => {
  assert.deepEqual(lab([0, 0, 0]), [0, 0, 0]);
  for (const [rgb, target] of [
    [
      [255, 255, 255],
      [100, 0, 0],
    ],
    [
      [255, 0, 0],
      [53.24, 80.09, 67.2],
    ],
  ]) {
    lab(rgb).forEach((v, i) => assert.ok(Math.abs(v - target[i]) < 0.02));
  }
});
function portrait(rgb, sharp = true) {
  const data = new Uint8ClampedArray(400 * 400 * 4);
  const p = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.55 }));
  p[234] = { x: 0.2, y: 0.5 };
  p[454] = { x: 0.8, y: 0.5 };
  p[152] = { x: 0.5, y: 0.8 };
  p[159] = { x: 0.35, y: 0.35 };
  p[386] = { x: 0.65, y: 0.35 };
  for (const [outer, inner, bottom, x] of [
    [33, 133, 145, 0.35],
    [263, 362, 374, 0.65],
  ]) {
    p[outer] = { x: x - 0.05, y: 0.37 };
    p[inner] = { x: x + 0.05, y: 0.37 };
    p[bottom] = { x, y: 0.39 };
  }
  for (let i = 0; i < 400 * 400; i++) data.set(sharp && Math.floor(i / 400) === 140 ? [0, 0, 0] : rgb, i * 4);
  if (sharp)
    for (let y = 144; y <= 152; y++)
      for (let x = 100; x < 300; x++) data.set([180, 180, 180], (400 * y + x) * 4);
  return [{ width: 400, height: 400, data }, p];
}
test("automatic palettes use hue and contrast, without user selections", () => {
  const warm = Array(5).fill([60, 10, 19]),
    cool = Array(5).fill([60, 19, 10]);
  assert.equal(suggestSeason(warm, 32).season, "spring");
  assert.equal(suggestSeason(warm, 10).season, "autumn");
  assert.equal(suggestSeason(cool, 32).season, "winter");
  assert.equal(suggestSeason(cool, 10).season, "summer");
  assert.equal(suggestSeason(Array(5).fill([60, 16, 19]), 20).tone, 2);
  assert.notDeepEqual(suggestSeason(warm, 20).palette, suggestSeason(cool, 20).palette);
});
test("blocks missing color, cast, mixed light and low exposure", () => {
  const regions = Array(5).fill([50, 15, 20]),
    eyes = Array(2).fill([65, 3, 4]);
  assert.throws(() => checkLighting(Array(5).fill([50, 0, 0]), eyes), /cast/);
  assert.throws(() => checkLighting(regions, Array(2).fill([65, 6, 26])), /cast/);
  assert.throws(() => checkLighting(regions.with(0, [50, 15, 2]), eyes), /mixed/);
  assert.throws(() => checkLighting(regions, Array(2).fill([20, 1, 2])), /exposure/);
});
test("samples change with the image", () => {
  assert.equal(readPortrait(...portrait([102, 72, 52])).hex, "#664834");
  assert.equal(readPortrait(...portrait([208, 160, 128])).hex, "#d0a080");
});
test("rejects clipped, blurry and tilted portraits", () => {
  assert.throws(() => readPortrait(...portrait([255, 248, 239])), /exposure/);
  assert.throws(() => readPortrait(...portrait([102, 72, 52], false)), /blur/);
  const [img, p] = portrait([102, 72, 52]);
  p[1].x = 0.25;
  assert.throws(() => readPortrait(img, p), /pose/);
});
test("all four choices affect the palette", () => {
  const base = paletteFor([0, 0, 0, 0]);
  assert.equal(new Set(base).size, 40);
  const featured = new Set();
  for (const warm of [0, 1])
    for (const intensity of [0, 1]) {
      const shades = paletteFor([warm, 2, intensity, 2]);
      assert.equal(new Set(shades).size, 40);
      featured.add(shades[0]);
    }
  assert.equal(featured.size, 4);
  for (let i = 0; i < 4; i++) assert.notDeepEqual(base, paletteFor([0, 0, 0, 0].with(i, 1)));
});
