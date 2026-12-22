// HTML of the site's pages, from published records only (src/published.js).
import { JOURNAL_TITLE, LICENSE, PUBLISHER, PUBLISHER_ADDRESS, PUBLISHER_FULL } from "./config.js";
import { abstractOf, doiOf, isAbstract, isRefs, landingUrlOf, refParts } from "./doi.js";
import { UI, t } from "./i18n.js";

export const LANG_LABEL = { en: "English", ko: "한국어", zh: "简体中文", ja: "日本語" };
export const LANG_ORDER = ["en", "ko", "zh", "ja"];
const HTML_LANG = { en: "en", ko: "ko", zh: "zh-Hans", ja: "ja", de: "de" };

// The line over a translated paper, in its language (as in the app).
const MT_NOTE = {
  ko: "자동 번역본입니다. 수치·화학식·인용은 원문 그대로이며, 정확한 표현은 영어 원문을 기준으로 합니다.",
  zh: "本文为机器翻译。数值、化学式和引用与原文一致，措辞以英文原文为准。",
  ja: "機械翻訳です。数値・化学式・引用は原文のままで、正確な表現は英語の原文を基準とします。",
  de: "Maschinelle Übersetzung. Zahlen, Formeln und Zitate stehen wie im Original; maßgeblich ist der englische Originaltext.",
};
const ORIGINAL_LINK = { ko: "영어 원문", zh: "英文原文", ja: "英語の原文", de: "Englisches Original" };

export const TAGLINE = UI.tagline.en;
const DESCRIPTION = "Open-access computational materials studies run in MatPlay, published daily by astralQ.";

/** The fixed disclosure line of a paper page. Never "peer review". */
export const disclosureOf = (rec) => (rec.reproduced
  ? "Written by MatPlay AI and checked by automated reproduction and two independent reviews."
  : "Written by MatPlay AI and checked by two independent reviews.");

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * @param {{ formulaText: Function, diagram: any, config: any, look: any }} ctx
 */
export function makeRenderer(ctx) {
  const { formulaText, diagram, config, look } = ctx;
  const ORIGIN = config.SITE_ORIGIN;
  const APP = config.APP_ORIGIN;
  const prefix = config.DOI_PREFIX;

  /** Text with formula counts as subscripts. */
  const F = (s) => formulaText(String(s ?? "")).map((p) => (p.sub ? `<sub>${esc(p.text)}</sub>` : esc(p.text))).join("");
  /** Text with its DOIs linked. */
  const Rich = (s) => refParts(s).map((p) => (p.doi ? `<a href="https://doi.org/${esc(p.doi)}" rel="noopener">https://doi.org/${esc(p.doi)}</a>` : F(p.text))).join("");
  const tagLabel = (t) => "#" + String(t.name).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  const tagHref = (t) => `/?${t.group === "node" ? "node" : t.group}=${encodeURIComponent(t.name)}`;
  // Same rule as the app: papers out by 11/05/2026 keep their COVER colour (by paper key), later papers take COVER_LIGHT (by displayed number).
  const coverColor = (r) => (look.COVER_KEPT.has(r.key)
    ? look.COVER[(Number(r.key) - 1) % look.COVER.length] || look.COVER[0]
    : look.COVER_LIGHT[(Number(r.num) - 1) % look.COVER_LIGHT.length] || look.COVER_LIGHT[0]);
  const paperPath = (key, lang = "en") => `/papers/${key}/${lang === "en" ? "" : lang + "/"}`;
  const doiOfRec = (r) => doiOf(r.key, prefix);
  const linkOf = (r) => (doiOfRec(r) ? `https://doi.org/${doiOfRec(r)}` : landingUrlOf(r.key, ORIGIN));
  const year = (r) => r.day.slice(0, 4);

  // ---- Citations ----
  /** "Reuse and citation must credit: ..." (CC BY 4.0 attribution as the journal specifies it). */
  const creditOf = (r) => `Reuse and citation must credit: ${PUBLISHER}, ${JOURNAL_TITLE} No. ${r.num}, ${linkOf(r)}, licensed under ${LICENSE.name}.`;
  const verList = (r) => (ctx.versions?.[r.key] || []).slice().sort((a, b) => a.version - b.version);
  const verOf = (r) => verList(r).reduce((a, v) => Math.max(a, v.version), 1);
  const plainCite = (r) => `${PUBLISHER} (${year(r)}). ${r.title}. ${JOURNAL_TITLE}, No. ${r.num}${verOf(r) > 1 ? `, Version ${verOf(r)}` : ""}. ${linkOf(r)}`;
  const bib = (s) => String(s).replace(/([&%$#_])/g, "\\$1").replace(/[{}]/g, "");
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const bibtexOf = (r) => [
    `@article{mpj${String(r.key).padStart(3, "0")},`,
    `  author    = {{${PUBLISHER}}},`,
    `  title     = {${bib(r.title)}},`,
    `  journal   = {${JOURNAL_TITLE}},`,
    `  year      = {${year(r)}},`,
    `  month     = ${MONTHS[Number(r.day.slice(5, 7)) - 1]},`,
    `  number    = {${r.num}},`,
    ...(doiOfRec(r) ? [`  doi       = {${doiOfRec(r)}},`] : []),
    `  url       = {${linkOf(r)}},`,
    `  publisher = {${PUBLISHER}},`,
    `  note      = {${LICENSE.name}}`,
    `}`,
  ].join("\n");
  const risOf = (r) => [
    ["TY", "JOUR"], ["AU", PUBLISHER], ["TI", r.title], ["JO", JOURNAL_TITLE], ["T2", JOURNAL_TITLE], ["IS", r.num],
    ["PY", year(r)], ["DA", r.day.replace(/-/g, "/")], ["PB", PUBLISHER], ...(doiOfRec(r) ? [["DO", doiOfRec(r)]] : []),
    ["UR", linkOf(r)], ["LA", "en"], ["AB", abstractOf(r).replace(/\s+/g, " ")], ["N1", creditOf(r)], ["ER", ""],
  ].map(([k, v]) => `${k}  - ${v}`).join("\r\n") + "\r\n";

  // ---- Workflow diagrams (the app's diagram layout, drawn as SVG) ----
  let diagN = 0;
  const diagramSvg = (L, label) => {
    const id = `ah${++diagN}`;
    const ink = diagram.estimateInk;
    const parts = [`<svg class="wf-diag" width="${L.w}" height="${L.h}" viewBox="0 0 ${L.w} ${L.h}" role="img" aria-label="${esc(label)}">`,
      `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path class="ah" d="M0 1L9 5L0 9z"/></marker></defs>`];
    for (const e of L.edges) parts.push(`<path class="e" d="${esc(e.d)}" marker-end="url(#${id})"/>`);
    for (const m of L.nodes) {
      const n = diagram.stackFront(m);
      const b = diagram.textBaselines(n, ink, formulaText);
      parts.push("<g>");
      for (const r of diagram.stackBacks(m)) parts.push(`<rect class="n" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="8"/>`);
      parts.push(`<rect class="n" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8"/>`);
      parts.push(`<rect class="a" x="${n.x}" y="${n.y + n.h / 2 - 7}" width="2.5" height="14" rx="1.25"/>`);
      parts.push(`<text class="t" x="${n.x + 14}" y="${b.title}">${esc(n.title)}</text>`);
      n.lines.forEach((l, k) => {
        const t = formulaText(l).map((p) => (p.sub ? `<tspan baseline-shift="-${diagram.SUB_DROP}em" font-size="${diagram.SUB_SCALE}em">${esc(p.text)}</tspan>` : esc(p.text))).join("");
        parts.push(`<text class="l" x="${n.x + 14}" y="${b.lines[k]}">${t}</text>`);
      });
      parts.push("</g>");
    }
    parts.push("</svg>");
    return parts.join("");
  };

  const coverImg = (r, cls = "c-img", style = "") => {
    const c = r.cover;
    const inner = c.kind === "structure" && r.coverData ? `<img data-structure="${r.coverData}" alt="Crystal structure of ${esc(c.formula)}" hidden>`
      : c.kind === "fig" && r.figs.get(c.src) ? `<img class="c-fig" src="/fig/${r.figs.get(c.src).hash}.png" alt="" loading="lazy">`
      : c.kind === "diagram" ? diagramSvg(c.layout, r.comp)
      : `<span class="c-comp">${F(r.comp)}</span>`;
    return `<div class="${cls}"${style ? ` style="${style}"` : ""}>${inner}</div>`;
  };

  // ---- Words in the reader's language ----
  // A paper's title and card summary in `l`: its translation, else English. A language without a
  // written summary takes the first sentences of the translated abstract.
  const titleOf = (r, l) => (l === "en" ? r.title : r.translations[l]?.title || r.title);
  const briefOf = (r, l) => {
    if (l === "en" || !r.brief) return r.brief;
    if (r.briefs?.[l]) return r.briefs[l];
    const i = r.sections.findIndex(isAbstract);
    const sec = i >= 0 ? r.translations[l]?.sections?.[i] : null;
    const text = sec ? sec.blocks.filter((b) => b.t === "p").map((b) => b.text).join(" ").replace(/\s+/g, " ").trim() : "";
    if (!text) return r.brief;
    let out = "";
    for (const part of text.split(/(?<=[\u3002\uff0e.!?\uff01\uff1f])\s*/u)) {
      if (out && out.length + part.length > 150) break;
      out += part;
      if (out.length >= 90) break;
    }
    return out || text.slice(0, 150);
  };
  // On the paper list (one page for every language) each piece is written in all languages and the
  // page shows the reader's (assets/site.js); elsewhere the page's own language is written.
  const each = (fn) => LANG_ORDER.map((l) => `<span data-l="${l}"${l === "en" ? "" : " hidden"}>${fn(l)}</span>`).join("");
  const word = (lang, k) => (lang ? esc(t(lang, k)) : `<span data-i18n="${k}">${esc(t("en", k))}</span>`);

  // ---- Cover card ----
  const arrow = `<svg width="19" height="8" viewBox="0 0 19 8" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M0.75 4H18M14.75 0.9L18 4L14.75 7.1"/></svg>`;
  const continuing = (s) => s.replace(/[.\u3002\s]+$/u, "") + "\u2026";
  const card = (r, lang = null) => {
        const of = (g) => r.tags.filter((t) => t.group === g).map((t) => t.name).join("|");
    const hay = [r.title, ...Object.values(r.translations).map((t) => t.title), r.comp, r.num, `no.${r.num}`, ...r.tags.map((t) => t.name), ...r.keywords, r.brief].join(" ").toLowerCase();
    const href = lang && lang !== "en" && r.translations[lang] ? paperPath(r.key, lang) : paperPath(r.key);
    const title = lang ? F(titleOf(r, lang)) : each((l) => F(titleOf(r, l)));
    const brief = r.brief ? (lang ? F(continuing(briefOf(r, lang))) : each((l) => F(continuing(briefOf(r, l))))) : "";
    return `<a class="teo-cov${r.brief ? " flips" : ""}" href="${href}" data-hay="${esc(hay)}" data-field="${esc(of("field"))}" data-material="${esc(of("material"))}" data-node="${esc(of("node"))}" data-track="${esc(r.track || "")}" data-num="${Number(r.num)}" data-title="${esc(String(r.title).replace(/<[^>]+>/g, "").toLowerCase())}" data-langs="${LANG_ORDER.filter((l) => l !== "en" && r.translations[l]).join(" ")}">`
      + `<div class="f-in"><div class="f-face f-front" style="background:${coverColor(r)}">`
      + `<div class="c-top"><span>No.${r.num}</span></div>`
      + coverImg(r)
      + `<div class="c-title">${title}</div>`
      + `<div class="c-tags">${r.tags.map((t) => `<span class="c-tag">${esc(tagLabel(t))}</span>`).join("")}</div>`
      + `<div class="c-bot"><span>${r.date}</span></div></div>`
      + (r.brief ? `<div class="f-face f-back" style="background:${coverColor(r)}" aria-hidden="true"><div class="c-top"><span>No.${r.num}</span></div><p class="c-brief">${brief}</p><span class="c-read">${word(lang, "readMore")} ${arrow}</span></div>` : "")
      + `</div></a>`;
  };

  // ---- Page shell ----
  const shell = ({ title, description, path, lang = "en", head = "", body, nav = "", paper = null }) => `<!DOCTYPE html>
<html lang="${HTML_LANG[lang] || "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${ORIGIN}${path}">
<link rel="icon" href="/favicon.png">
<link rel="license" href="${LICENSE.url}">
<link rel="alternate" type="application/atom+xml" title="${JOURNAL_TITLE}" href="/feed.xml">
<meta property="og:site_name" content="${JOURNAL_TITLE}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${ORIGIN}${path}">
<meta name="twitter:card" content="summary">
${head}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3/dist/tabler-icons.min.css">
<link rel="stylesheet" href="${ctx.assets.css}">
<script src="${ctx.assets.js}" defer></script>
</head>
<body>
<header class="top"><div class="wrap">
${nav === "papers" ? "" : '<a class="brand" href="/"><img src="/matplay-logo.png" alt="" width="36" height="36"><span><em>MatPlay</em> Journal</span></a>'}
<span class="top-r"><span class="lang-sel" title="${esc(t(lang, "language"))}"><i class="ti ti-world" aria-hidden="true"></i><select id="lang-sel" aria-label="${esc(t(lang, "language"))}"${paper ? ` data-paper="${paper.key}"` : ""}>${LANG_ORDER.map((l) => `<option value="${l}" lang="${HTML_LANG[l]}"${l === lang ? " selected" : ""}${paper && !paper.langs.includes(l) ? " disabled" : ""}>${LANG_LABEL[l]}</option>`).join("")}</select><i class="ti ti-chevron-down" aria-hidden="true"></i></span></span>
</div></header>
<main><div class="wrap">
${body}
</div></main>
<footer class="foot"><div class="wrap foot-row">
<div class="foot-co"><strong>${PUBLISHER_FULL.toUpperCase()}</strong><span>${PUBLISHER_ADDRESS}</span></div>
<div class="foot-r">
<nav class="foot-nav"><a href="/policies/"${nav === "policies" ? ' class="on"' : ""}>${nav === "papers" && !paper ? word(null, "policies") : esc(t(lang, "policies"))}</a></nav>
<span class="foot-cp">&copy; ${new Date().getUTCFullYear()} astralQ Inc. All rights reserved.</span>
</div></div></footer>
<button class="to-top" id="to-top" type="button" aria-label="${esc(t(lang, "backTop"))}"${nav === "papers" && !paper ? ' data-i18n-aria="backTop"' : ""} hidden><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 15V3M3.5 8.5L9 3l5.5 5.5"/></svg></button>
</body>
</html>
`;

  // ---- Index ----
  const indexPage = (records) => {
    const uniq = (g) => [...new Set(records.flatMap((r) => r.tags.filter((t) => t.group === g).map((t) => t.name)))].sort((a, b) => a.localeCompare(b));
    const tracks = [...new Set(records.map((r) => r.track).filter(Boolean))].sort();
    const sel = (key, k, opts) => (opts.length ? `<select data-filter="${key}" aria-label="${t("en", k)}" data-i18n-aria="${k}"><option value="" data-i18n="${k}">${t("en", k)}</option>${opts.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}</select>` : "");
    const issn = config.JOURNAL_ISSN ? `ISSN ${esc(config.JOURNAL_ISSN)}` : "ISSN pending";
    const body = `<div class="teo-mast"><img class="mast-logo" src="/matplay-logo.png" alt="" width="56" height="56"><div class="mast-t"><b><em>MatPlay</em> Journal</b><span data-i18n="tagline">${esc(TAGLINE)}</span></div></div>
${config.JOURNAL_ISSN ? `<div class="strip"><span>${issn}</span></div>` : ""}
<div class="tools">
${sel("field", "allFields", uniq("field"))}
${sel("material", "allMaterials", uniq("material"))}
${sel("node", "allCalcs", uniq("node"))}
${sel("track", "allTracks", tracks)}
<button class="clear" id="clear" type="button" data-i18n="clearAll" hidden>Clear all</button>
<label class="teo-search"><i class="ti ti-search"></i><input id="q" type="search" placeholder="Search papers" aria-label="Search papers" data-i18n-ph="search" data-i18n-aria="search" autocomplete="off"></label>
<span class="views" role="group" aria-label="View"><button type="button" data-view="grid" aria-label="Card view" title="Card view" data-i18n-aria="cardView" data-i18n-title="cardView"><i class="ti ti-layout-grid"></i></button><button type="button" data-view="list" aria-label="List view" title="List view" data-i18n-aria="listView" data-i18n-title="listView"><i class="ti ti-list"></i></button></span>
</div>
<div class="sortbar"><div class="chips" id="chips" hidden></div><span class="sort-l" data-i18n="sortBy">Sort by</span><select id="sort" aria-label="Sort by" data-i18n-aria="sortBy"><option value="" data-i18n="newest">Newest first</option><option value="old" data-i18n="oldest">Oldest first</option><option value="title" data-i18n="titleAZ">Title (A–Z)</option></select></div>
<div class="grid" id="papers">
${records.map((r) => card(r)).join("\n")}
</div>
<div class="teo-empty" id="empty" data-i18n="noMatch" hidden>No papers match.</div>
<nav class="pager" id="pager" aria-label="Pages" hidden></nav>`;
    const head = `<meta property="og:type" content="website">\n`;
    return shell({ title: JOURNAL_TITLE, description: DESCRIPTION, path: "/", head, body, nav: "papers" });
  };

  // ---- Paper ----
  const figNum = (b, i) => { const m = /^\s*Fig(?:ure|\.)?\s*(\d+)/i.exec(b.caption || ""); return m ? m[1] : String(i); };
  let pageLang = "en";
  const figHtml = (r, b, i) => {
    const f = r.figs.get(b.src);
    if (!f) return "";
    const n = figNum(b, i);
    const wh = f.size ? ` width="${f.size.w}" height="${f.size.h}"` : "";
    const link = `${landingUrlOf(r.key, ORIGIN)}#fig-${n}`;
    const cite = `${PUBLISHER}, ${JOURNAL_TITLE} No. ${r.num}, Figure ${n}. ${link} (${LICENSE.name})`;
    return `<figure id="fig-${n}"><button type="button" class="zoom" data-zoom aria-label="Enlarge figure ${n}"><img src="/fig/${f.hash}.png"${wh} alt="${esc(b.caption ? b.caption.slice(0, 160) : "Figure " + n)}" loading="lazy"></button>${b.caption ? `<figcaption>${F(b.caption)}</figcaption>` : ""}<div class="fig-act"><button type="button" data-cite-text="${esc(cite)}"><i class="ti ti-quote" aria-hidden="true"></i>${esc(t(pageLang, "citeFig"))}</button><a href="#fig-${n}" aria-label="${esc(t(pageLang, "link"))} ${n}"><i class="ti ti-link" aria-hidden="true"></i>${esc(t(pageLang, "link"))}</a></div></figure>`;
  };
  let figCount = 0;
  const blockHtml = (r, b, refs) => {
    if (b.t === "h") return `<h3>${F(b.text)}</h3>`;
    if (b.t === "cap") return `<p class="cap">${F(b.text)}</p>`;
    if (b.t === "fig") return figHtml(r, b, ++figCount);
    if (b.t === "table") {
      const [h, ...rows] = b.rows;
      return `<div class="tblw"><table class="teo-tbl"><thead><tr>${h.map((c) => `<th>${F(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${F(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    }
    return `<p${refs ? ' class="ref"' : ""}>${Rich(b.text)}</p>`;
  };

  /** Google Scholar (Highwire) tags of a paper, as [name, content] pairs. English page only. */
  const citationMetaOf = (r) => {
    const d = r.day.replace(/-/g, "/");
    const tags = [
      ["citation_title", r.title],
      ["citation_author", PUBLISHER],
      ["citation_publication_date", d],
      ["citation_online_date", d],
      ["citation_journal_title", JOURNAL_TITLE],
      ["citation_publisher", PUBLISHER],
      ["citation_issue", r.num],
      ["citation_abstract_html_url", landingUrlOf(r.key, ORIGIN)],
      ["citation_fulltext_html_url", landingUrlOf(r.key, ORIGIN)],
    ];
    if (r.pdf) tags.push(["citation_pdf_url", `${ORIGIN}/pdf/${r.pdf}.pdf`]);
    if (doiOfRec(r)) tags.push(["citation_doi", doiOfRec(r)]);
    if (config.JOURNAL_ISSN) tags.push(["citation_issn", config.JOURNAL_ISSN]);
    tags.push(["citation_language", "en"]);
    if (r.keywords.length) tags.push(["citation_keywords", r.keywords.join("; ")]);
    return tags;
  };
  const descriptionOf = (r) => {
    const s = String(abstractOf(r) || r.title).replace(/\s+/g, " ").trim();
    return s.length <= 300 ? s : s.slice(0, 297).replace(/\s+\S*$/, "") + "\u2026";
  };

  const glance = (r, shown, lang) => {
    if (!r.brief) return "";
    const first = shown.sections.flatMap((x) => x.blocks).find((x) => x.t === "fig" && r.figs.get(x.src));
    const f = first && r.figs.get(first.src);
    const n = first ? figNum(first, 1) : "";
    return `<aside class="glance" aria-label="${esc(t(lang, "atGlance"))}">${f ? `<a class="g-fig" href="#fig-${n}"><img src="/fig/${f.hash}.png" alt="" loading="lazy"></a>` : ""}<div class="g-txt"><div class="s-lbl">${esc(t(lang, "atGlance"))}</div><p>${F(briefOf(r, lang))}</p></div></aside>`;
  };
  const paperPage = (r, lang, related) => {
    const tr = lang === "en" ? null : r.translations[lang];
    const shown = tr || { title: r.title, sections: r.sections };
    const langs = LANG_ORDER.filter((l) => l === "en" || r.translations[l]);
    const doi = doiOfRec(r);
    const path = paperPath(r.key, lang);
    figCount = 0;
    pageLang = lang;
    const secs = shown.sections.map((s, i) => ({ id: `sec-${i + 1}`, title: s.title, html: s.blocks.map((b) => blockHtml(r, b, isRefs(r.sections[i] || s))).join("\n") }));
    if (r.si.length || r.scope) {
      secs.push({
        id: "si", title: t(lang, "si"),
        html: `<div class="teo-si">${r.si.map((it) => `<figure><h3>${F(it.role)}</h3>${diagramSvg(it.layout, it.role)}${it.note ? `<figcaption class="si-note">${F(it.note)}</figcaption>` : ""}</figure>`).join("")}${r.scope ? `<p>${F(r.scope)}</p>` : ""}</div>`,
      });
    }
    const reproduce = `${APP}/apps?paper=${encodeURIComponent(r.key)}&reproduce=1`;
    const badges = [
      r.track ? `<span class="badge">${esc(t(lang, "track"))} ${esc(r.track)}</span>` : "",
      
    ].join("");
    const notices = (ctx.notices[r.key] || []).map((n) => `<div class="notice"><b>${esc(t(lang, "notice"))}, ${esc(n.date)}.</b> ${F(n.text)}</div>`).join("");
    const vl = verList(r);
    const cur = verOf(r);
    const versionBlock = cur > 1 ? `<div class="vers"><div><b>${esc(t(lang, "version"))} ${cur}</b> &middot; ${esc(vl[vl.length - 1].date)}${vl[vl.length - 1].summary ? ` &mdash; ${F(vl[vl.length - 1].summary)}` : ""}</div>${vl.length > 1 ? `<div class="vers-list">${esc(t(lang, "earlier"))} ${vl.slice(0, -1).map((v) => `<span>v${v.version} (${esc(v.date)})${v.summary ? ": " + F(v.summary) : ""}</span>`).join("")}</div>` : ""}</div>` : "";
    const main = `<div class="badges">${badges}</div>
<div class="teo-meta"><b>MATPLAY JOURNAL</b><span>No.${r.num}</span><span>${esc(t(lang, "published"))} ${r.date}</span></div>
${versionBlock}<h1>${F(shown.title)}</h1>
<p class="byline">${PUBLISHER} <span style="color:var(--tx3)">${esc(t(lang, "organization"))}</span> &middot; ${JOURNAL_TITLE} No.${r.num}</p>
${doi ? `<p class="doi">DOI <a href="https://doi.org/${esc(doi)}">https://doi.org/${esc(doi)}</a></p>` : ""}
<p class="teo-status"><b>${esc(t(lang, r.reproduced ? "discRepro" : "discReview"))}</b> ${esc(t(lang, "noExp"))}</p>
${notices}${tr ? `<div class="teo-mt" lang="${HTML_LANG[lang]}"><i class="ti ti-language" aria-hidden="true"></i><span>${esc(MT_NOTE[lang])} <a href="${paperPath(r.key)}" lang="en" style="color:var(--accent)">${esc(ORIGINAL_LINK[lang])}</a></span></div>` : ""}
<div class="teo-dtags">${r.tags.map((t) => `<a class="teo-hash" href="${tagHref(t)}">${esc(tagLabel(t))}</a>`).join("")}</div>
${glance(r, shown, lang)}
<article class="teo-body">
${secs.map((s) => `<section id="${s.id}"><h2>${F(s.title)}</h2>\n${s.html}</section>`).join("\n")}
</article>
${related.length ? `<div class="teo-rel" id="related"><h2>${esc(t(lang, "related"))}</h2><div class="grid">${related.map((x) => card(x, lang)).join("")}</div></div>` : ""}`;
    const credit = creditOf(r);
    const side = `<aside class="teo-side">
${coverImg(r, "c-img", `background:${coverColor(r)};color:#fff`)}
<div class="acts">
${r.reproducible ? `<a class="mbtn primary" href="${esc(reproduce)}" target="_blank" rel="noopener"><i class="ti ti-player-play"></i>${esc(t(lang, "reproduce"))}<i class="ti ti-external-link ext"></i></a>` : ""}
${r.pdf ? `<a class="mbtn" href="/pdf/${r.pdf}.pdf" download="MatPlay-Journal-No${r.num}.pdf"><i class="ti ti-download"></i>PDF</a>` : ""}
<details class="cite"><summary><i class="ti ti-quote"></i>${esc(t(lang, "cite"))}<i class="ti ti-chevron-down chev"></i></summary><div class="cite-in">
<p class="cite-note">${esc(t(lang, "citeNote", { lic: LICENSE.name }))}</p>
<div class="cite-h">${esc(t(lang, "citation"))}<button type="button" data-copy="cite-plain" data-copied="${esc(t(lang, "copied"))}">${esc(t(lang, "copy"))}</button></div><pre class="plain" id="cite-plain">${esc(plainCite(r))}</pre>
<div class="cite-dl">${esc(t(lang, "download"))} <a href="/papers/${r.key}/cite.bib" download="MatPlay-Journal-No${r.num}.bib">BibTeX</a><a href="/papers/${r.key}/cite.ris" download="MatPlay-Journal-No${r.num}.ris">RIS</a></div>
</div></details>
${r.reproducible ? `<p class="env">${esc(t(lang, "env"))}</p>` : ""}
</div>
<div class="toc-box"><div class="s-lbl">${esc(t(lang, "contents"))}</div><ul class="toc">${secs.map((s) => `<li><a href="#${s.id}">${F(s.title)}</a></li>`).join("")}${related.length ? `<li><a href="#related">${esc(t(lang, "related"))}</a></li>` : ""}</ul></div>
${r.keywords.length ? `<div><div class="s-lbl">${esc(t(lang, "keywords"))}</div><div class="teo-kw">${r.keywords.map((k) => `<a href="/?q=${encodeURIComponent(k)}" title="${esc(t(lang, "kwTitle"))}">${F(k)}</a>`).join("")}</div></div>` : ""}
</aside>`;
    const alt = langs.map((l) => `<link rel="alternate" hreflang="${HTML_LANG[l]}" href="${ORIGIN}${paperPath(r.key, l)}">`).join("\n") + `\n<link rel="alternate" hreflang="x-default" href="${ORIGIN}${paperPath(r.key)}">\n`;
    const meta = lang === "en" ? citationMetaOf(r).map(([n, c]) => `<meta name="${n}" content="${esc(c)}">`).join("\n") + "\n" : "";
    const og = `<meta property="og:type" content="article">\n<meta property="article:published_time" content="${new Date(r.at).toISOString()}">\n`
      + (r.cover.kind === "fig" && r.figs.get(r.cover.src) ? `<meta property="og:image" content="${ORIGIN}/fig/${r.figs.get(r.cover.src).hash}.png">\n` : "");
    const body = `<a class="teo-back" href="/"><i class="ti ti-arrow-left"></i>${esc(t(lang, "allPapers"))}</a>
<div class="teo-det"><div>${main}</div>${side}</div>`;
    return shell({ title: `${shown.title} | ${JOURNAL_TITLE} No.${r.num}`, description: lang === "en" ? descriptionOf(r) : shown.title, path, lang, head: meta + alt + og, body, nav: "papers", paper: { key: r.key, langs } });
  };

  // ---- Text pages ----
  const doc = (title, lead, inner, path, nav) => shell({ title: `${title} | ${JOURNAL_TITLE}`, description: lead, path, nav, body: `<div class="doc"><h1>${esc(title)}</h1><p class="lead">${esc(lead)}</p>${inner}</div>` });
  const mail = `<a href="mailto:${config.CONTACT_EMAIL}">${config.CONTACT_EMAIL}</a>`;
  const lic = `<a href="${LICENSE.url}" rel="license">${LICENSE.name}</a>`;

  const policiesPage = () => doc("Editorial and correction policy", "How MatPlay Journal papers are written, checked, corrected and reused.", `
<h2 id="writing">Writing and checks</h2>
<p>Every paper is written by MatPlay AI, which picks the topic, runs the computations in MatPlay and writes the manuscript from the results. Papers report computational results only; no experimental validation is claimed unless a paper says so.</p>
<p>Before publication each paper passes two independent reviews of its methods, numbers, claims and references, and most are also run again in MatPlay to confirm the published numbers. These checks are not peer review in the sense of a traditional journal.</p>
<h2 id="corrections">Corrections</h2>
<p>Published papers are not edited. An error found after publication is reported in a dated notice at the top of the paper's page. A change of content is issued as a new version: the paper's page shows the current version number, its date and a short summary of what changed. A paper keeps one DOI and one address; DOIs are never deleted or reused, and a paper's page is never removed.</p>
<h2 id="license">License and reuse</h2>
<p>Papers, figures, tables and PDFs are open access under ${lic}. Reuse requires credit: <b>&ldquo;${PUBLISHER}, ${JOURNAL_TITLE} No. &lt;number&gt;, &lt;DOI or paper URL&gt;&rdquo;</b>. Each paper's Cite panel gives this credit filled in.</p>
<h2 id="contact">Contact</h2>
<p>Questions, error reports and permission requests: ${mail}.</p>`, "/policies/", "policies");

  const notFoundPage = () => shell({ title: `Page not found | ${JOURNAL_TITLE}`, description: "Page not found.", path: "/404", body: `<div class="doc"><h1>Page not found</h1><p class="lead">There is no page at this address. <a href="/">All papers</a></p></div>` });

  // ---- Feed, sitemap, robots ----
  const feed = (records, now) => {
    const x = (s) => esc(s);
    const updated = new Date(records.length ? Math.max(...records.map((r) => r.at)) : now).toISOString();
    return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>${JOURNAL_TITLE}</title>
<subtitle>${x(DESCRIPTION)}</subtitle>
<id>${ORIGIN}/</id>
<link href="${ORIGIN}/"/>
<link rel="self" href="${ORIGIN}/feed.xml"/>
<updated>${updated}</updated>
<author><name>${PUBLISHER}</name></author>
<rights>${LICENSE.name}</rights>
${records.slice(0, 50).map((r) => `<entry>
<title>${x(r.title)}</title>
<id>${landingUrlOf(r.key, ORIGIN)}</id>
<link href="${landingUrlOf(r.key, ORIGIN)}"/>
<published>${new Date(r.at).toISOString()}</published>
<updated>${new Date(r.at).toISOString()}</updated>
<author><name>${PUBLISHER}</name></author>
<summary>${x(`${JOURNAL_TITLE} No.${r.num}. ${descriptionOf(r)}`)}</summary>
${r.tags.map((t) => `<category term="${x(t.name)}"/>`).join("")}
</entry>`).join("\n")}
</feed>
`;
  };
  const sitemap = (records) => {
    const u = (loc, lastmod, alts = []) => `<url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}${alts.map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${h}"/>`).join("")}</url>`;
    const latest = records.length ? records[0].day : undefined;
    const rows = [u(`${ORIGIN}/`, latest), u(`${ORIGIN}/policies/`)];
    for (const r of records) {
      const langs = LANG_ORDER.filter((l) => l === "en" || r.translations[l]);
      const alts = langs.map((l) => [HTML_LANG[l], ORIGIN + paperPath(r.key, l)]);
      for (const l of langs) rows.push(u(ORIGIN + paperPath(r.key, l), r.day, alts));
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join("\n")}\n</urlset>\n`;
  };
  // Search engines and scholarly indexers may read everything. AI training and bulk-scraping
// crawlers are asked to stay out. A request that well-behaved crawlers honour; Cloudflare bot
// rules cover the ones that ignore it.
  const AI_CRAWLERS = ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "CCBot", "Google-Extended", "Applebot-Extended", "PerplexityBot", "Perplexity-User", "Bytespider", "Amazonbot", "meta-externalagent", "FacebookBot", "cohere-ai", "Diffbot", "ImagesiftBot", "Omgilibot", "YouBot", "Timpibot", "Kangaroo Bot", "DuckAssistBot", "MistralAI-User"];
  const robots = () => `User-agent: *\nAllow: /\n\n${AI_CRAWLERS.map((a) => `User-agent: ${a}`).join("\n")}\nDisallow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;

  return { indexPage, paperPage, policiesPage, notFoundPage, feed, sitemap, robots, risOf, bibtexOf, plainCite, creditOf, citationMetaOf, descriptionOf, paperPath, card, F };
}
