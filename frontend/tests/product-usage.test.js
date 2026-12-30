import test from "node:test";
import assert from "node:assert/strict";
import { productUsage } from "../src/utils/product-usage.js";

const en = text => text;
const cleanser = { name: "Hydrating Cleanser", category: "Cleanser" };
test("front-only cleanser guidance is marked as general", () => {
  const guide = productUsage(cleanser, en);
  assert.equal(guide.general, true);
  assert.equal(guide.title, "Morning or evening");
  assert.equal(productUsage(cleanser, (_, ar) => ar).title, "صباحًا أو مساءً");
});
test("printed directions take priority", () => {
  const guide = productUsage({ ...cleanser, timing: "Evening", instructions: "Rinse" }, en);
  assert.deepEqual(guide, { title: "Evening", text: "Rinse", general: false });
});
test("do not guess active or unknown product schedules", () => {
  for (const name of ["Salicylic Acid Cleanser", "Retinol"]) {
    assert.equal(productUsage({ ...cleanser, name }, en).title, "Timing not shown");
  }
  assert.equal(productUsage({ category: "Serum" }, en).title, "Timing not shown");
});
