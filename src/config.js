// Site and DOI settings (journal.config.json) and the command-line options every script takes.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The MatPlay app checkout the papers are read from, unless --app or MATPLAY_APP says otherwise:
 * a sibling folder of this repository. */
export const DEFAULT_APP = path.join(ROOT, "..", "mp-wt-doi");

export const JOURNAL_TITLE = "MatPlay Journal";
export const PUBLISHER = "astralQ";
export const PUBLISHER_FULL = "astralQ Inc.";
export const PUBLISHER_ADDRESS = "125 Newbury Street, STE 200, Framingham, MA 01701, USA";
export const LICENSE = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };

/**
 * journal.config.json, with environment overrides of the same names (CI can set DOI_PREFIX and the
 * rest as repository variables without a commit).
 * @returns {{ SITE_ORIGIN: string, APP_ORIGIN: string, DOI_PREFIX: string, DEPOSITOR_EMAIL: string, JOURNAL_ISSN: string, JOURNAL_DOI: string, CONTACT_EMAIL: string }}
 */
export function loadConfig(file = path.join(ROOT, "journal.config.json"), env = process.env) {
  const c = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const k of Object.keys(c)) if (typeof env[k] === "string" && env[k] !== "") c[k] = env[k];
  c.SITE_ORIGIN = String(c.SITE_ORIGIN || "").replace(/\/+$/, "");
  c.APP_ORIGIN = String(c.APP_ORIGIN || "").replace(/\/+$/, "");
  return c;
}

/**
 * --app <path>, --now <ISO or ms>, --out <dir> and flags, from argv.
 * @param {string[]} argv
 */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = { flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const [k, inline] = a.slice(2).split(/=(.*)/s);
    const next = argv[i + 1];
    if (inline !== undefined) out[k] = inline;
    else if (next !== undefined && !next.startsWith("--")) { out[k] = next; i++; }
    else out.flags.add(k);
  }
  return out;
}

/** The build instant: --now (ISO date-time or epoch ms), else the current time. */
export function nowOf(v) {
  if (v === undefined || v === "") return Date.now();
  const ms = /^\d+$/.test(String(v)) ? Number(v) : Date.parse(String(v));
  if (!Number.isFinite(ms)) throw new Error(`--now: not a date-time: ${v}`);
  return ms;
}

export const appPathOf = (args) => path.resolve(args.app || process.env.MATPLAY_APP || DEFAULT_APP);
