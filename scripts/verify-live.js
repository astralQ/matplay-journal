// npm run verify-live -- --app <path> [--origin <url>] [--now <ISO>]
// After a deploy: every paper published now must answer 200 on the live site, and the next slot's
// paper must answer 404. Retries for a few minutes while the new version spreads. Exits 1 otherwise.
import { appPathOf, loadConfig, nowOf, parseArgs } from "../src/config.js";
import { loadApp } from "../src/app.js";
import { publishedKeys } from "../src/published.js";

const args = parseArgs();
const cfg = loadConfig();
const origin = String(args.origin || cfg.SITE_ORIGIN).replace(/\/+$/, "");
const now = nowOf(args.now === undefined ? Date.now() : args.now);
const app = await loadApp(appPathOf(args));
const keys = publishedKeys(app, now);
const order = app.catalog.PUBLISH_ORDER;
const next = order.find((no) => !keys.includes(no));

const status = async (key) => {
  try { return (await fetch(`${origin}/papers/${key}/`, { redirect: "manual", headers: { "cache-control": "no-cache" } })).status; }
  catch { return 0; }
};

let problems = [];
for (let attempt = 1; attempt <= 12; attempt++) {
  problems = [];
  for (const key of keys) if ((await status(key)) !== 200) problems.push(`/papers/${key}/ is not live`);
  if (next && (await status(next)) === 200) problems.push(`/papers/${next}/ is live but not yet published`);
  if (!problems.length) break;
  if (attempt < 12) await new Promise((r) => setTimeout(r, 15000));
}
console.log(`Live check at ${new Date(now).toISOString()}: ${keys.length} published papers expected on ${origin}.`);
if (problems.length) {
  for (const p of problems.slice(0, 50)) console.error("  " + p);
  console.error(`FAILED: ${problems.length} finding(s).`);
  process.exit(1);
}
console.log("OK: every published paper is live and the next one is not.");
