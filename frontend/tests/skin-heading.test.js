import assert from "node:assert/strict";
import { test } from "node:test";
import { skinHeading } from "../src/utils/skin-heading.js";

test("incomplete readings leave the skin type unspecified", () => {
  for (const value of [undefined, null, "", "   ", {}]) {
    assert.deepEqual(skinHeading(value), { title: "", reason: "" });
  }
});

test("valid readings keep the skin type and reason", () => {
  assert.deepEqual(skinHeading("dry (low moisture)"), { title: "Dry Skin", reason: "Low moisture" });
});
