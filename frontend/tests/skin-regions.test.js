import test from "node:test";
import assert from "node:assert/strict";
import { mappedAreas } from "../src/utils/skin-regions.js";

test("one eye finding follows the lower lid and never paints the eye", () => {
  const mesh = Array.from({length:478}, () => ({x:.75,y:.4}));
  mesh[10].y = .1;
  mesh[152].y = .9;
  [33,7,163,144,145,153,154,155,133].forEach((id,i) => {mesh[id].x=.2+i*.025;});
  mesh[362].x=.65;
  mesh[263].x=.85;
  const item = {icon:"eyes",regions:[[350,240,430,380]]};
  const areas = mappedAreas(item,mesh);
  assert.equal(areas.length,1);
  assert.ok(areas[0].points.split(" ").every(p => Number(p.split(",")[1])>400));
  assert.deepEqual(mappedAreas(item,null),[]);
  assert.deepEqual(mappedAreas(item,false),[]);
});
test("original stays clean and overlapping boxes are deduplicated", () => {
  assert.deepEqual(mappedAreas(null,null),[]);
  const areas = mappedAreas({icon:"spots",regions:[[300,200,340,240],[302,203,339,242]]},null);
  assert.equal(areas.length,1);
  assert.equal(areas[0].cx,220);
  assert.equal(areas[0].cy,320);
});
