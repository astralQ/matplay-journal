// The gate check: scans a built site for anything of a paper that is not published at `now` (its
// key in paths and links, its title in any language, its summary, its number, its DOI, its PDF,
// figure or cover file) and for files the published papers do not account for.
import fs from "node:fs";
import path from "node:path";
import { LANGS } from "./app.js";
import { hashOf, publishedKeys, publishedRecords } from "./published.js";
import { structureSvg } from "./structure.js";
import { doiSuffixOf } from "./doi.js";

const TEXT = /\.(html|xml|txt|json|svg|js|css|ris|bib)$|^_headers$/;
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const entities = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
const plain = (s) => s.replace(/<[^>]*>/g, "").replace(/&(#39|amp|lt|gt|quot|apos|nbsp);/g, (_, e) => entities[e]).replace(/\s+/g, " ").toLowerCase();
const norm = (s) => String(s).replace(/\s+/g, " ").toLowerCase();
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * @returns {{ ok: boolean, problems: string[], published: string[], unpublished: string[], scanned: number }}
 */
export function checkGate({ app, now, dir }) {
  const problems = [];
  const pub = new Set(publishedKeys(app, now));
  const records = publishedRecords(app, now);
  const all = new Set([...app.catalog.JOURNAL.map((p) => p.no), ...app.textOf.keys()]);
  const unpub = [...all].filter((k) => !pub.has(k));

  // What a published paper legitimately ships.
  const okFig = new Set(records.flatMap((r) => [...r.figs.values()].map((f) => f.hash)));
  const okPdf = new Set(records.map((r) => r.pdf).filter(Boolean));
  const okCover = new Set(records.filter((r) => r.cover.kind === "structure").map((r) => { const s = structureSvg(r.cover.structure); return s ? hashOf(s) : ""; }));

  // Needles per unpublished paper.
  const needles = []; // { key, what, test(text, plainText) }
  const addStr = (key, what, s, minLen = 12) => {
    const n = norm(s).trim();
    if (n.length >= minLen) needles.push({ key, what, hit: (_raw, pl, rawLow) => rawLow.includes(n) || pl.includes(n) });
  };
  const addRe = (key, what, re) => needles.push({ key, what, hit: (raw) => re.test(raw) });
  for (const key of unpub) {
    const t = app.textOf.get(key);
    if (t?.title) addStr(key, "title", t.title);
    for (const l of LANGS) { const tr = app.translations[l]?.[key]; if (tr?.title) addStr(key, `${l} title`, tr.title, 8); }
    const b = app.briefs[key];
    if (b?.en) addStr(key, "summary", b.en.slice(0, 80));
    if (b?.ko) addStr(key, "summary (ko)", b.ko.slice(0, 40), 8);
    addRe(key, "page path", new RegExp(`/papers/${reEsc(key)}(?:/|\\b)`));
    addRe(key, "app link", new RegExp(`paper=${reEsc(key)}(?![\\w])`));
    addRe(key, "DOI suffix", new RegExp(reEsc(doiSuffixOf(key)) + "(?!\\d)"));
    addRe(key, "citation key", new RegExp(`mpj${String(key).padStart(3, "0")}(?!\\d)`));
    if (app.pdfs[key] && !okPdf.has(app.pdfs[key])) addRe(key, "PDF hash", new RegExp(app.pdfs[key]));
    for (const src of Object.keys(app.figs).filter((s) => s.startsWith(`${key}-`))) {
      const h = hashOf(Buffer.from(app.figs[src], "base64"));
      if (!okFig.has(h)) addRe(key, `figure ${src}`, new RegExp(h));
    }
    const st = app.structures[key]?.structure;
    if (st) { const s = structureSvg(st); const h = s && hashOf(s); if (h && !okCover.has(h)) addRe(key, "cover file", new RegExp(h)); }
  }
  // Display numbers not yet reached.
  const order = app.catalog.PUBLISH_ORDER;
  for (let k = pub.size; k < order.length + 5; k++) {
    const num = app.catalog.displayNo(k);
    addRe(order[k] || "?", `number No.${num}`, new RegExp(`No\\.\\s?${num}(?!\\d)`));
  }

  // Scan.
  const files = walk(dir);
  let scanned = 0;
  for (const f of files) {
    const rel = path.relative(dir, f).split(path.sep).join("/");
    const m = /^papers\/([^/]+)\//.exec(rel);
    if (m && !pub.has(m[1])) problems.push(`${rel}: page of unpublished paper ${m[1]}`);
    const pdf = /^pdf\/(.+)\.pdf$/.exec(rel);
    if (pdf && !okPdf.has(pdf[1])) problems.push(`${rel}: PDF not of a published paper`);
    const fig = /^fig\/(.+)\.png$/.exec(rel);
    if (fig && !okFig.has(fig[1])) problems.push(`${rel}: figure not of a published paper`);
    const cov = /^cover\/(.+)\.svg$/.exec(rel);
    if (cov && !okCover.has(cov[1])) problems.push(`${rel}: cover not of a published paper`);
    if (!TEXT.test(path.basename(f)) && !TEXT.test(f)) continue;
    const raw = fs.readFileSync(f, "utf8");
    const rawLow = norm(raw);
    const pl = plain(raw);
    scanned++;
    for (const n of needles) if (n.hit(raw, pl, rawLow)) problems.push(`${rel}: ${n.what} of unpublished paper ${n.key}`);
  }
  // Every published paper is there.
  for (const k of pub) if (!fs.existsSync(path.join(dir, "papers", k, "index.html"))) problems.push(`papers/${k}/index.html missing (published)`);
  return { ok: problems.length === 0, problems, published: [...pub], unpublished: unpub, scanned };
}
