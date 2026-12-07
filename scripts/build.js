// npm run build -- --app <path to the MatPlay app checkout> [--now <ISO date-time>] [--out <dir>]
import { appPathOf, nowOf, parseArgs } from "../src/config.js";
import { build } from "../src/build.js";

const args = parseArgs();
const t0 = Date.now();
const r = await build({ appPath: appPathOf(args), now: nowOf(args.now), ...(args.out ? { out: args.out } : {}) });
console.log(`Built ${r.out} at ${new Date(r.now).toISOString()}: ${r.papers.length} papers, ${r.pages} pages, ${r.files} files (${((Date.now() - t0) / 1000).toFixed(1)} s).`);
