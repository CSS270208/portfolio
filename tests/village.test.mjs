import { test } from "node:test";
import assert from "node:assert/strict";
import village from "../village.js";

test("local clock advances both hands through noon and midnight", () => {
  for (const hour of [0, 12]) {
    const time = village.villageTime(new Date(2026, 0, 1, hour));
    assert.equal(time.hour, 0);
    assert.equal(time.minute, 0);
  }
  assert.deepEqual(village.villageTime(new Date(2026, 2, 1, 15, 30)),
    { hour: 105, minute: 180 });
});
