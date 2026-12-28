import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("partial sync distinguishes two missing profiles from a full outage", async () => {
  const source = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const snapshot = runInNewContext(source("profile-stats.js") + "\nprofileSnapshot");
  const status = {};
  let data = { ...snapshot };
  delete data.leetcode;
  delete data.codechef;
  let sync;
  const button = {
    addEventListener(_, listener) { sync = listener; },
    setAttribute() {},
    removeAttribute() {},
  };
  runInNewContext(source("stats.js"), {
    profileSnapshot: snapshot,
    document: {
      querySelector: (selector) => selector === ".sync-button" ? button : status,
      querySelectorAll: () => [],
    },
    window: {},
    location: { protocol: "https:" },
    matchMedia: () => ({ matches: true, addEventListener() {} }),
    setInterval() {},
    AbortSignal,
    fetch: async () => ({ ok: true, json: async () => data }),
  });
  await new Promise(setImmediate);
  assert.equal(status.textContent, "2 profiles using saved data");
  data = {};
  await sync();
  assert.match(status.textContent, /^Sync unavailable/);
  assert.equal(button.disabled, false);
});
