import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SaveMakeupLookBody,
  SaveMakeupLookResponse,
  ListMakeupLooksResponse,
} from "../api/api-zod/src/generated/api.js";
import { EXTRA_DEFAULTS, normalizeLook } from "../src/utils/look-settings.js";
const legacy = {
  name: "Legacy rose",
  lipColor: "#be526f",
  blushColor: "#dc8295",
  eyeColor: "#b98095",
  intensity: 0.65,
  lipEnabled: true,
  blushEnabled: true,
  eyeEnabled: true,
};
const effects = ["foundation", "concealer", "contour", "highlighter", "eyeliner", "lashes"];
test("older requests and historical JSON rows acquire safe disabled defaults", () => {
  const request = SaveMakeupLookBody.parse(legacy);
  const row = { ...legacy, id: 12, createdAt: "2026-11-12T00:00:00Z" };
  const [saved] = ListMakeupLooksResponse.parse([row]);
  for (const effect of effects) {
    assert.equal(request[`${effect}Enabled`], false);
    assert.equal(saved[`${effect}Enabled`], false);
    assert.match(saved[`${effect}Color`], /^#[a-fA-F0-9]{6}$/);
  }
  assert.deepEqual(normalizeLook(saved), normalizeLook(legacy));
});
test("every shade and toggle survives request, JSON storage and response round-trip", () => {
  const full = { ...legacy, ...EXTRA_DEFAULTS };
  effects.forEach((effect, j) => {
    full[`${effect}Enabled`] = true;
    full[`${effect}Color`] = ["#251b19", "#503A2C", "#90604f", "#CDA56F", "#123456", "#654321"][j];
  });
  const parsed = SaveMakeupLookBody.parse(full);
  const stored = JSON.parse(JSON.stringify(parsed));
  const response = SaveMakeupLookResponse.parse({ ...stored, id: 13, createdAt: "2026-11-12T00:00:00Z" });
  assert.deepEqual(normalizeLook(response), normalizeLook(full));
  for (const effect of effects) {
    const toggled = SaveMakeupLookBody.parse({ ...full, [`${effect}Enabled`]: false });
    assert.equal(toggled[`${effect}Enabled`], false);
    assert.equal(toggled[`${effect}Color`], full[`${effect}Color`]);
  }
});
test("new fields reject invalid colors, nulls and non-booleans rather than hiding errors", () => {
  for (const effect of effects) {
    for (const value of ["red", "#abc", "#12345600", "url(x)", null, 42]) {
      assert.equal(SaveMakeupLookBody.safeParse({ ...legacy, [`${effect}Color`]: value }).success, false);
    }
    for (const value of ["false", 1, null]) {
      assert.equal(SaveMakeupLookBody.safeParse({ ...legacy, [`${effect}Enabled`]: value }).success, false);
    }
  }
  assert.equal(SaveMakeupLookBody.safeParse({ ...legacy, intensity: 0 }).success, true);
  assert.equal(SaveMakeupLookBody.safeParse({ ...legacy, intensity: 1.1 }).success, false);
});
test("applying a legacy look replaces all previously enabled extra effects", () => {
  const active = normalizeLook({ ...legacy, ...EXTRA_DEFAULTS });
  for (const effect of effects) active[`${effect}Enabled`] = true;
  const applied = normalizeLook(legacy);
  for (const effect of effects) assert.equal(applied[`${effect}Enabled`], false);
  assert.equal("name" in applied, false);
  assert.deepEqual(normalizeLook({ ...legacy, foundationEnabled: undefined }), applied);
});
test("only look settings are returned for persistence; photos and row metadata are excluded", () => {
  const input = { ...legacy, image: "not-a-real-image", userId: "ignored", id: 4 };
  assert.equal("image" in SaveMakeupLookBody.parse(input), false);
  assert.equal("userId" in SaveMakeupLookBody.parse(input), false);
  assert.equal("image" in normalizeLook(input), false);
  assert.equal("id" in normalizeLook(input), false);
});
import { INHERITED_INTENSITY_KEYS, presetIntensities, roundedStrengths } from "../src/utils/look-settings.js";
test("legacy looks inherit old global intensity for the nine effects, brows preserved", () => {
  const n = normalizeLook({ ...legacy, intensity: 0.4, browsIntensity: 0.8 });
  for (const k of INHERITED_INTENSITY_KEYS) assert.equal(n[k], 0.4);
  assert.equal(n.browsIntensity, 0.8);
  const zero = normalizeLook({ ...legacy, intensity: 0, browsIntensity: 0.8 });
  for (const k of INHERITED_INTENSITY_KEYS) assert.equal(zero[k], 0);
  assert.equal(zero.browsIntensity, 0, "legacy global 0 suppresses brows");
});
test("explicit 0 is preserved, not defaulted; global 0 does not override explicit strengths", () => {
  for (const k of INHERITED_INTENSITY_KEYS) {
    assert.equal(normalizeLook({ ...legacy, intensity: 0.9, [k]: 0 })[k], 0);
    assert.equal(normalizeLook({ ...legacy, intensity: 0, [k]: 0.7 })[k], 0.7);
  }
  const modern = normalizeLook({ ...legacy, intensity: 0, lashesIntensity: 0.7, browsIntensity: 0.8 });
  assert.equal(modern.browsIntensity, 0.8, "modern saved brows ignore legacy compatibility intensity");
  assert.deepEqual(normalizeLook(modern), modern, "normalization is stable after saving");
});
test("all strengths roundtrip through request, storage and response", () => {
  const full = { ...legacy, ...EXTRA_DEFAULTS, browsIntensity: 0.33 };
  INHERITED_INTENSITY_KEYS.forEach((k, j) => {
    full[k] = j / 10;
  });
  const look = roundedStrengths(normalizeLook(full));
  const body = SaveMakeupLookBody.parse({ name: "x", ...look });
  const res = SaveMakeupLookResponse.parse({
    ...JSON.parse(JSON.stringify(body)),
    id: 1,
    createdAt: "2026-11-12T00:00:00Z",
  });
  INHERITED_INTENSITY_KEYS.forEach((k, j) => assert.equal(res[k], j / 10));
  assert.equal(res.browsIntensity, 0.33);
  assert.deepEqual(normalizeLook(res), look);
});
test("presets reset every strength; saved looks replace rather than merge", () => {
  const active = normalizeLook({ ...legacy, lipIntensity: 0.1, browsIntensity: 0.9 });
  const preset = { ...active, ...EXTRA_DEFAULTS, ...presetIntensities() };
  for (const k of INHERITED_INTENSITY_KEYS) assert.equal(preset[k], 0.65);
  assert.equal(preset.browsIntensity, EXTRA_DEFAULTS.browsIntensity);
  const applied = normalizeLook({ ...legacy, intensity: 0.3 });
  assert.equal(applied.lipIntensity, 0.3);
  assert.equal(applied.browsIntensity, EXTRA_DEFAULTS.browsIntensity);
});
