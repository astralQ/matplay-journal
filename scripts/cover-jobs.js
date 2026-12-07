// Writes .build/cover-jobs.json: the CIF of every published structure cover, built with the app's own
// converters, keyed by content hash. scripts/render-covers.js draws them with 3Dmol (the app's engine).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "../src/config.js";
import { loadApp } from "../src/app.js";
import { publishedRecords, hashOf } from "../src/published.js";

const appPath = process.argv[process.argv.indexOf("--app") + 1] || "../mp-wt-doi";
const app = await loadApp(appPath);
const lib = await import(pathToFileURL(path.resolve(ROOT, appPath, "web/lib/structure.ts")).href);
const jobs = {};
for (const r of publishedRecords(app, Date.now() + 40 * 864e5)) {
  if (r.cover.kind !== "structure") continue;
  const cif = lib.structureToCIF(lib.withBoundaryImages(r.cover.structure).st);
  if (!cif) continue;
  const els = [...new Set((r.cover.structure.sites || []).flatMap((s) => (s.species || []).map((sp) => sp.element || "")).filter(Boolean))];
  jobs[hashOf(cif).slice(0, 16)] = { cif, els };
}
fs.mkdirSync(path.join(ROOT, ".build"), { recursive: true });
fs.writeFileSync(path.join(ROOT, ".build", "cover-jobs.json"), JSON.stringify(jobs));
console.log(Object.keys(jobs).length + " covers");
