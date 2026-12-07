// npm run check-gate -- --app <path> [--now <ISO>] [--dir dist]
// Without --now, the instant of the last build (.build/last-build.json). Exits 1 on any finding.
import fs from "node:fs";
import path from "node:path";
import { ROOT, appPathOf, nowOf, parseArgs } from "../src/config.js";
import { loadApp } from "../src/app.js";
import { checkGate } from "../src/gate.js";

const args = parseArgs();
const dir = path.resolve(args.dir || path.join(ROOT, "dist"));
let now = args.now;
if (now === undefined) {
  const f = path.join(ROOT, ".build", "last-build.json");
  if (!fs.existsSync(f)) { console.error("No --now and no record of the last build."); process.exit(2); }
  now = JSON.parse(fs.readFileSync(f, "utf8")).now;
}
now = nowOf(now);
const app = await loadApp(appPathOf(args));
const r = checkGate({ app, now, dir });
console.log(`Gate check at ${new Date(now).toISOString()}: ${r.published.length} published, ${r.unpublished.length} not published, ${r.scanned} text files scanned.`);
if (!r.ok) {
  for (const p of r.problems.slice(0, 200)) console.error("  " + p);
  console.error(`FAILED: ${r.problems.length} finding(s).`);
  process.exit(1);
}
console.log("OK: nothing of an unpublished paper in the output.");
