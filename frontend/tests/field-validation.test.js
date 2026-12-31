import { test } from "node:test";
import assert from "node:assert/strict";
import { validBudget, validWaterInterval } from "../src/utils/field-validation.js";

test("optional budget accepts JOD and Arabic or Western digits", () => {
  for (const value of ["", "  ", "0", "30.500", "٣٠٫٥", "JD 12", "45 دينار", "999999,999"])
    assert.equal(validBudget(value), true, value);
  for (const value of ["abc", "-1", "1000000", "1.2345", "3..5", "٣٠ دولار"])
    assert.equal(validBudget(value), false, value);
});

test("water reminders require whole minutes from 30 through 480", () => {
  for (const minutes of [30, 31, 480]) assert.equal(validWaterInterval(minutes), true);
  for (const minutes of [0, 29, 30.5, 481, NaN]) assert.equal(validWaterInterval(minutes), false);
});
