// Crossref DOI deposits for MatPlay Journal papers (schema 5.3.1, journal articles).
//
// Off until everything it needs is set: DOI_PREFIX and DEPOSITOR_EMAIL (journal.config.json; the
// ISSN and journal DOI are optional) and the CROSSREF_USERNAME / CROSSREF_PASSWORD secrets. Until
// then runDeposit returns without a request or a write.
//
// There is no record of past deposits: Crossref accepts a deposit of a DOI it already has (the
// newer metadata replaces the older), so each daily run deposits every paper published in the last
// RECENT_DAYS days. A day whose run failed is covered by the next runs; `--all` deposits every
// published paper (backfill, or after a metadata change).
// Crossref's answer to an upload only says the file was queued; the result of processing goes to
// DEPOSITOR_EMAIL.
import { JOURNAL_TITLE, PUBLISHER } from "./config.js";
import { abstractOf, doiOf, landingUrlOf, referencesOf } from "./doi.js";

export const CROSSREF_DEPOSIT_URL = "https://doi.crossref.org/servlet/deposit";
const SCHEMA = "5.3.1";
/** Papers per upload file. */
export const DEPOSIT_BATCH = 25;

/** Text for XML element content and attribute values. Characters XML 1.0 forbids are dropped. */
export function xmlEscape(s) {
  return String(s ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

/**
 * The deposit settings in force, or null while deposits are off.
 * @param {ReturnType<import("./config.js").loadConfig>} config
 * @param {Record<string, string | undefined>} env  CROSSREF_USERNAME, CROSSREF_PASSWORD
 */
export function crossrefConfig(config, env = process.env) {
  const prefix = String(config?.DOI_PREFIX || "");
  const email = String(config?.DEPOSITOR_EMAIL || "");
  const user = String(env?.CROSSREF_USERNAME || "");
  const pass = String(env?.CROSSREF_PASSWORD || "");
  if (!prefix || !email || !user || !pass) return null;
  return { prefix, email, user, pass, issn: String(config.JOURNAL_ISSN || ""), journalDoi: String(config.JOURNAL_DOI || ""), origin: config.SITE_ORIGIN };
}

/**
 * A published paper as deposited (from src/published.js), or null without a prefix.
 * @returns {{ key: string, doi: string, title: string, day: string, abstract: string, url: string, citations: { key: string, doi: string, text: string }[] } | null}
 */
export function depositRecordOf(rec, { prefix, origin }) {
  const doi = doiOf(rec?.key, prefix);
  if (!doi) return null;
  // Only references carrying a DOI are cited (one citation per reference, its first DOI).
  const citations = referencesOf(rec).flatMap((r, i) => (r.dois.length ? [{ key: `ref${i + 1}`, doi: r.dois[0], text: r.text }] : []));
  return { key: rec.key, doi, title: rec.title, day: rec.day, abstract: abstractOf(rec), url: landingUrlOf(rec.key, origin), citations };
}

const dateXml = (day) => {
  const [y, m, d] = day.split("-");
  return `<publication_date media_type="online"><month>${m}</month><day>${d}</day><year>${y}</year></publication_date>`;
};

/**
 * Crossref deposit XML (schema 5.3.1) for one or more papers of the journal. Pure.
 * @param {NonNullable<ReturnType<typeof depositRecordOf>>[]} papers
 * @param {{ batchId: string, timestamp: number | string, email: string, issn?: string, journalDoi?: string, journalUrl: string }} opts
 */
export function buildDepositXml(papers, { batchId, timestamp, email, issn = "", journalDoi = "", journalUrl }) {
  if (!papers.length) throw new Error("no papers to deposit");
  const x = xmlEscape;
  const article = (p) => [
    `<journal_article publication_type="full_text" language="en">`,
    `<titles><title>${x(p.title)}</title></titles>`,
    `<contributors><organization sequence="first" contributor_role="author">${x(PUBLISHER)}</organization></contributors>`,
    ...(p.abstract ? [`<jats:abstract>${p.abstract.split(/\n{2,}/).map((t) => `<jats:p>${x(t)}</jats:p>`).join("")}</jats:abstract>`] : []),
    dateXml(p.day),
    `<doi_data><doi>${x(p.doi)}</doi><resource>${x(p.url)}</resource></doi_data>`,
    ...(p.citations.length ? [`<citation_list>${p.citations.map((c) => `<citation key="${x(c.key)}"><doi>${x(c.doi)}</doi><unstructured_citation>${x(c.text)}</unstructured_citation></citation>`).join("")}</citation_list>`] : []),
    `</journal_article>`,
  ].join("\n");
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<doi_batch version="${SCHEMA}" xmlns="http://www.crossref.org/schema/${SCHEMA}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:jats="http://www.ncbi.nlm.nih.gov/JATS1" xsi:schemaLocation="http://www.crossref.org/schema/${SCHEMA} https://www.crossref.org/schemas/crossref${SCHEMA}.xsd">`,
    `<head>`,
    `<doi_batch_id>${x(batchId)}</doi_batch_id>`,
    `<timestamp>${x(timestamp)}</timestamp>`,
    `<depositor><depositor_name>${x(PUBLISHER)}</depositor_name><email_address>${x(email)}</email_address></depositor>`,
    `<registrant>${x(PUBLISHER)}</registrant>`,
    `</head>`,
    `<body>`,
    `<journal>`,
    `<journal_metadata language="en">`,
    `<full_title>${x(JOURNAL_TITLE)}</full_title>`,
    ...(issn ? [`<issn media_type="electronic">${x(issn)}</issn>`] : []),
    ...(journalDoi ? [`<doi_data><doi>${x(journalDoi)}</doi><resource>${x(journalUrl)}</resource></doi_data>`] : []),
    `</journal_metadata>`,
    ...papers.map(article),
    `</journal>`,
    `</body>`,
    `</doi_batch>`,
    ``,
  ].join("\n");
}

/** Days back a daily run deposits. */
export const RECENT_DAYS = 3;
const DAY_MS = 86400000;

/** The keys due at `now` (oldest first): published within RECENT_DAYS days; every one with `all`. */
export function dueKeys(records, now, { all = false, days = RECENT_DAYS } = {}) {
  return [...records].sort((a, b) => a.slot - b.slot).filter((r) => r.at <= now && (all || now - r.at < days * DAY_MS)).map((r) => r.key);
}

/** Sends one deposit file. Crossref answers 200 with a page saying SUCCESS when it queued the file. */
async function upload(cfg, xml, name, doFetch) {
  const form = new FormData();
  form.append("operation", "doMDUpload");
  form.append("login_id", cfg.user);
  form.append("login_passwd", cfg.pass);
  form.append("fname", new Blob([xml], { type: "application/xml" }), name);
  const r = await doFetch(CROSSREF_DEPOSIT_URL, { method: "POST", body: form });
  const body = await r.text().catch(() => "");
  if (r.ok && /SUCCESS/i.test(body) && !/FAILURE/i.test(body)) return { ok: true };
  return { ok: false, error: `HTTP ${r.status}: ${body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200)}` };
}

/**
 * Deposits the papers due at `now` (dueKeys), one upload per DEPOSIT_BATCH papers. A no-op while
 * deposits are off.
 * @param {{ cfg: ReturnType<typeof crossrefConfig>, records: any[], now?: number, all?: boolean, days?: number, dryRun?: boolean, fetch?: typeof fetch }} o
 *   records: the published papers (src/published.js), any order
 */
export async function runDeposit({ cfg, records, now = Date.now(), all = false, days = RECENT_DAYS, dryRun = false, fetch: doFetch = fetch }) {
  if (!cfg) return { configured: false, deposited: [] };
  const keys = dueKeys(records, now, { all, days });
  const out = { configured: true, deposited: [], batches: [], errors: [] };
  if (dryRun) Object.assign(out, { dryRun: true, keys: [], xml: [] });
  for (let i = 0; i < keys.length; i += DEPOSIT_BATCH) {
    const papers = keys.slice(i, i + DEPOSIT_BATCH).map((k) => depositRecordOf(records.find((r) => r.key === k), { prefix: cfg.prefix, origin: cfg.origin })).filter(Boolean);
    if (!papers.length) continue;
    const batchId = `mpj-${new Date(now).toISOString().replace(/\D/g, "").slice(0, 14)}-${i / DEPOSIT_BATCH + 1}`;
    const xml = buildDepositXml(papers, { batchId, timestamp: now + i / DEPOSIT_BATCH, email: cfg.email, issn: cfg.issn, journalDoi: cfg.journalDoi, journalUrl: `${cfg.origin}/` });
    if (dryRun) { out.keys.push(...papers.map((p) => p.key)); out.xml.push(xml); continue; }
    const res = await upload(cfg, xml, `${batchId}.xml`, doFetch).catch((e) => ({ ok: false, error: String((e && e.message) || e).slice(0, 200) }));
    if (res.ok) { out.deposited.push(...papers.map((p) => p.key)); out.batches.push(batchId); }
    else out.errors.push(res.error);
  }
  return out;
}
