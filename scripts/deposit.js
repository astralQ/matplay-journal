// npm run deposit -- --app <path> [--now <ISO>] [--all] [--days 3] [--dry-run]
// Deposits the papers published in the last --days days (3 unless given) with Crossref; --all
// deposits every published paper (backfill). A no-op until DOI_PREFIX, DEPOSITOR_EMAIL,
// CROSSREF_USERNAME and CROSSREF_PASSWORD are all set. --dry-run prints the XML instead of sending.
import { appPathOf, loadConfig, nowOf, parseArgs } from "../src/config.js";
import { loadApp } from "../src/app.js";
import { publishedRecords } from "../src/published.js";
import { crossrefConfig, runDeposit } from "../src/crossref.js";

const args = parseArgs();
const config = loadConfig();
const dryRun = args.flags.has("dry-run");
// A dry run needs no credentials.
const cfg = crossrefConfig(config, dryRun ? { CROSSREF_USERNAME: "-", CROSSREF_PASSWORD: "-" } : process.env);
if (!cfg) {
  const missing = [["DOI_PREFIX", config.DOI_PREFIX], ["DEPOSITOR_EMAIL", config.DEPOSITOR_EMAIL], ["CROSSREF_USERNAME", process.env.CROSSREF_USERNAME], ["CROSSREF_PASSWORD", process.env.CROSSREF_PASSWORD]]
    .filter(([, v]) => !v).map(([k]) => k);
  console.log(`Crossref deposits are off (not set: ${missing.join(", ")}). Nothing sent.`);
  process.exit(0);
}
const now = nowOf(args.now);
const app = await loadApp(appPathOf(args));
const records = publishedRecords(app, now);
const r = await runDeposit({ cfg, records, now, all: args.flags.has("all"), days: args.days ? Number(args.days) : undefined, dryRun });
if (dryRun) {
  for (const x of r.xml) console.log(x);
  console.error(`Dry run: ${r.keys.length} paper(s): ${r.keys.join(", ")}`);
  process.exit(0);
}
console.log(`Deposited ${r.deposited.length} paper(s)${r.deposited.length ? ": " + r.deposited.join(", ") : ""}; batches ${r.batches.join(", ") || "none"}.`);
if (r.errors.length) {
  for (const e of r.errors) console.error("  " + e);
  process.exit(1);
}
