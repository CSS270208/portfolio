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
    {hour:105, minute:180, season:"spring"});
});

test("calendar seasons and weather are deterministic within ten minutes", () => {
  const seasons = ["winter","winter","spring","spring","spring","summer","summer","summer","autumn","autumn","autumn","winter"];
  for (const [month, season] of seasons.entries()) {
    const now = new Date(2026, month, 1, 8, 10);
    assert.equal(village.villageTime(now).season, season);
    const weather = village.villageWeather(now, season);
    now.setMinutes(19);
    assert.equal(village.villageWeather(now, season), weather);
    if (season !== "winter") assert.notEqual(weather, "snow");
  }
});
