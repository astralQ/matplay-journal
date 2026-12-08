// The page-view beacon endpoint (worker/index.js): what it writes to page_views, and what it refuses.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";

const fakeDb = () => {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return { bind: (...args) => ({ run: async () => { calls.push({ sql, args }); return {}; } }) };
    },
  };
};
const ORIGIN = "https://matplay-journal.astralq.com";
const post = (body, headers = { origin: ORIGIN }) =>
  new Request(`${ORIGIN}/api/track`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers });

test("a view is stored with the site's host, a clean path and a known device", async () => {
  const db = fakeDb();
  const req = post({ type: "view", vid: "v1", path: "/papers/12/?x=1", referrer: "https://example.com/", sessionId: "s1", device: "mobile" });
  const res = await worker.fetch(req, { ANALYTICS_DB: db });
  assert.equal(res.status, 204);
  assert.equal(db.calls.length, 1);
  const { sql, args } = db.calls[0];
  assert.match(sql, /INSERT OR IGNORE INTO page_views/);
  assert.equal(args[0], "v1");
  assert.equal(args[2], "s1");
  assert.equal(args[3], "/papers/12/");
  assert.equal(args[4], "https://example.com/");
  assert.equal(args[8], "mobile");
  assert.equal(args[9], "matplay-journal.astralq.com");
});

test("a dwell updates the view's time on page, capped at one hour", async () => {
  const db = fakeDb();
  await worker.fetch(post({ type: "dwell", vid: "v1", dwellMs: 9e9 }), { ANALYTICS_DB: db });
  assert.match(db.calls[0].sql, /UPDATE page_views SET dwell_ms/);
  assert.deepEqual(db.calls[0].args, [3_600_000, "v1"]);
});

test("other origins, bad JSON and other methods are refused; a missing store is a no-op", async () => {
  const db = fakeDb();
  assert.equal((await worker.fetch(post({ type: "view" }, { origin: "https://elsewhere.example" }), { ANALYTICS_DB: db })).status, 403);
  assert.equal((await worker.fetch(post("{not json"), { ANALYTICS_DB: db })).status, 400);
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/track`), { ANALYTICS_DB: db })).status, 405);
  assert.equal((await worker.fetch(post({ type: "view", vid: "v2" }), {})).status, 204);
  assert.equal(db.calls.length, 0);
});

test("everything else is served from the static assets", async () => {
  let asked = null;
  const ASSETS = { fetch: async (r) => { asked = new URL(r.url).pathname; return new Response("ok"); } };
  const res = await worker.fetch(new Request(`${ORIGIN}/papers/12/`), { ASSETS });
  assert.equal(await res.text(), "ok");
  assert.equal(asked, "/papers/12/");
});

test("the IP is stored only as a salted hash, and an address on the same page within 30 minutes is one view", async () => {
  const db = fakeDb();
  const req = () => new Request(`${ORIGIN}/api/track`, { method: "POST", body: JSON.stringify({ type: "view", vid: "v9", path: "/", sessionId: "s9" }), headers: { origin: ORIGIN, "cf-connecting-ip": "203.0.113.7" } });
  await worker.fetch(req(), { ANALYTICS_DB: db, IP_SALT: "pepper" });
  const call = db.calls[0];
  assert.match(call.sql, /WHERE NOT EXISTS/);
  const hash = call.args[10];
  assert.match(hash, /^[0-9a-f]{32}$/);
  assert.ok(!JSON.stringify(call.args).includes("203.0.113.7"));
  assert.equal(call.args[12], hash);
  assert.equal(call.args[13], "/");
  assert.equal(Date.parse(call.args[1]) - Date.parse(call.args[14]), 30 * 60 * 1000);
  const other = fakeDb();
  await worker.fetch(req(), { ANALYTICS_DB: other, IP_SALT: "another" });
  assert.notEqual(other.calls[0].args[10], hash);
});

test("without the salt or an address nothing is hashed and every view is stored", async () => {
  const db = fakeDb();
  await worker.fetch(post({ type: "view", vid: "v1" }), { ANALYTICS_DB: db });
  assert.equal(db.calls[0].args[10], null);
});
