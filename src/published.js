// The publication gate. A build at `now` sees only the papers published at `now`: in the app's
// publishing order with their slot (09:00 US Eastern on their day) reached. This module is the only
// code that reads the full source (src/app.js); everything after it (pages, lists, search data,
// sitemap, feed, related cards, PDFs, figures, covers, deposits) is built from what it returns, so
// nothing of a paper before its slot, or outside the publishing order, can reach the output.
import { createHash } from "node:crypto";
import { LANGS } from "./app.js";

const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
export const hashOf = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 24);

const isSi = (s) => /^supplementary/i.test(String(s?.title || "").trim());
const SCOPE_RE = /^Scope of experiments:/i;

/** The keys published at `now`, in slot order. */
export function publishedKeys(app, now) {
  const { publishedPapers, isPublished } = app.catalog;
  return publishedPapers(now).map((p) => p.no).filter((no) => isPublished(no, now) && app.textOf.has(no));
}

/**
 * Body sections as readers see them: the Supplementary Information (the manuscript's list of
 * workflow and run ids) is dropped. A translation drops the section at the original's SI position,
 * since its title is translated.
 */
function bodyOf(sections, siAt) {
  return (sections || []).filter((s, i) => !(siAt.has(i) || isSi(s))).map((s) => ({
    title: String(s.title || ""),
    blocks: (s.blocks || []).flatMap((b) => {
      if (b.t === "fig") return [{ t: "fig", src: String(b.src || ""), caption: String(b.caption || "") }];
      if (b.t === "table" && Array.isArray(b.rows) && b.rows.length) return [{ t: "table", rows: b.rows.map((r) => r.map((c) => String(c ?? ""))) }];
      if (b.t === "h" || b.t === "cap" || b.t === "p") return [{ t: b.t, text: String(b.text ?? "") }];
      return [];
    }),
  })).filter((s) => s.blocks.length);
}

/** PNG width and height from its IHDR chunk. */
function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(12) !== 0x49484452) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

/**
 * Every published paper at `now`, newest first, with all a page needs. Nothing else of the source
 * is passed on.
 * @param {Awaited<ReturnType<import("./app.js").loadApp>>} app
 * @param {number} now
 */
export function publishedRecords(app, now) {
  const c = app.catalog;
  const keys = publishedKeys(app, now);
  const figFile = (src) => {
    if (!own(app.figs, src)) return null;
    const bytes = Buffer.from(app.figs[src], "base64");
    return { src, bytes, hash: hashOf(bytes), size: pngSize(bytes) };
  };
  const records = keys.map((key) => {
    const meta = c.JOURNAL.find((p) => p.no === key);
    const text = app.textOf.get(key);
    const k = c.slotOf(key);
    const day = c.slotDay(k);
    const siAt = new Set((text.sections || []).flatMap((s, i) => (isSi(s) ? [i] : [])));
    const scope = (text.sections || []).filter(isSi).flatMap((s) => s.blocks || []).find((b) => b.t === "p" && SCOPE_RE.test(String(b.text || "")));
    const sections = bodyOf(text.sections, siAt);
    const translations = {};
    for (const lang of LANGS) {
      const tr = own(app.translations[lang], key) ? app.translations[lang][key] : null;
      if (tr && tr.title && Array.isArray(tr.sections)) translations[lang] = { title: String(tr.title), sections: bodyOf(tr.sections, siAt) };
    }
    const templates = (app.templates[key] || []).filter((t) => !(t.spec?.nodes || []).some((n) => app.isRetiredKind(n.kind)));
    // Figures referenced by the text in any language, and the cover figure.
    const figs = new Map();
    const want = (src) => { if (!figs.has(src)) { const f = figFile(src); if (f) figs.set(src, f); } };
    for (const s of [sections, ...Object.values(translations).map((t) => t.sections)].flat()) for (const b of s.blocks) if (b.t === "fig") want(b.src);
    const st = own(app.structures, key) ? app.structures[key] : null;
    const coverFigSrc = `${key}-${app.look.COVER_FIG[key] || 1}.png`;
    let cover;
    if (st?.structure) cover = { kind: "structure", structure: st.structure, formula: st.formula || meta.comp };
    else if (!app.look.COVER_DIAGRAM.has(key) && figFile(coverFigSrc)) { want(coverFigSrc); cover = { kind: "fig", src: coverFigSrc }; }
    else {
      const t = templates.find((x) => x.primary) || templates[0];
      cover = t ? { kind: "diagram", layout: app.diagram.diagramLayout(t.spec) } : { kind: "comp" };
    }
    const keywords = (text.keywords || []).map(String);
    const track = (keywords.find((w) => /^track:/i.test(w)) || "").replace(/^track:\s*/i, "") || null;
    const brief = own(app.briefs, key) ? app.briefs[key] : null;
    const pdf = own(app.pdfs, key) ? app.pdfs[key] : null;
    return {
      key,
      slot: k,
      num: c.displayNo(k),
      day,
      date: c.usDate(day),
      at: c.slotAt(k),
      title: String(text.title || ""),
      comp: meta.comp,
      tags: c.tagsOf(meta),
      keywords: keywords.filter((w) => !/^track:/i.test(w)),
      track,
      sections,
      translations,
      scope: scope ? String(scope.text) : null,
      si: templates.map((t) => ({ key: t.key, role: String(t.role || ""), primary: !!t.primary, note: t.note ? String(t.note) : "", layout: app.diagram.diagramLayout(t.spec) })),
      reproducible: templates.some((t) => t.primary),
      reproduced: app.reproduced.has(key),
      brief: brief ? String(brief.en || "") : "",
      briefs: brief ? Object.fromEntries(LANGS.filter((l) => brief[l]).map((l) => [l, String(brief[l])])) : {},
      cover,
      figs,
      pdf,
    };
  });
  return records.reverse();
}
