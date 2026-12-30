import test from "node:test";
import assert from "node:assert/strict";
import { clearSkinDraft, readSkinDraft, storeSkinDraft } from "../src/utils/skin-draft.js";

const storage = new Map();
Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
  setItem: (key, value) => storage.set(key, value),
  getItem: key => storage.get(key) ?? null,
  removeItem: key => storage.delete(key),
} });
test.beforeEach(() => storage.clear());

const profile = {
  skinFeel: "Comfortable", concerns: ["Uneven texture"], sensitivity: "Not sure",
  currentCare: "Gentle cleanser", lifestyle: "Mostly indoors", safety: "none",
  language: "en", country: "Jordan", budget: "30",
};

test("guest answers survive authentication and clear after saving", () => {
  assert.ok(storeSkinDraft(profile));
  assert.deepEqual(readSkinDraft().profile, profile);
  assert.equal(readSkinDraft(12).owner, null);
  assert.ok(storeSkinDraft(profile, 12));
  assert.deepEqual(readSkinDraft(12).profile, profile);
  clearSkinDraft();
  assert.equal(readSkinDraft(12), null);
});

test("another account cannot resume a claimed draft", () => {
  assert.ok(storeSkinDraft(profile, 12));
  assert.equal(readSkinDraft(13), null);
});

test("reject incomplete or expired answers", t => {
  storeSkinDraft({ ...profile, concerns: [] });
  assert.equal(readSkinDraft(), null);
  assert.ok(storeSkinDraft(profile));
  const later = Date.now() + 3600001;
  t.mock.method(Date, "now", () => later);
  assert.equal(readSkinDraft(), null);
});
