// HTML of the site's pages, from published records only (src/published.js).
import { JOURNAL_TITLE, LICENSE, PUBLISHER, PUBLISHER_ADDRESS, PUBLISHER_FULL } from "./config.js";
import { abstractOf, doiOf, isRefs, landingUrlOf, refParts } from "./doi.js";

export const LANG_LABEL = { en: "English", ko: "한국어", zh: "中文", ja: "日本語", de: "Deutsch" };
export const LANG_ORDER = ["en", "ko", "zh", "ja", "de"];
const HTML_LANG = { en: "en", ko: "ko", zh: "zh-Hans", ja: "ja", de: "de" };

// The line over a translated paper, in its language (as in the app).
const MT_NOTE = {
  ko: "자동 번역본입니다. 수치·화학식·인용은 원문 그대로이며, 정확한 표현은 영어 원문을 기준으로 합니다.",
  zh: "本文为机器翻译。数值、化学式和引用与原文一致，措辞以英文原文为准。",
  ja: "機械翻訳です。数値・化学式・引用は原文のままで、正確な表現は英語の原文を基準とします。",
  de: "Maschinelle Übersetzung. Zahlen, Formeln und Zitate stehen wie im Original; maßgeblich ist der englische Originaltext.",
};
const ORIGINAL_LINK = { ko: "영어 원문", zh: "英文原文", ja: "英語の原文", de: "Englisches Original" };

export const TAGLINE = "Written by MatPlay AI: it picks the topic, runs the computations, and writes the paper";
const DESCRIPTION = "Open-access computational materials studies run in MatPlay, published daily by astralQ.";
const ENV_NOTE = "Results computed at publication and results computed today can differ with the computational environment (engine and model versions, default settings, database). A reproduction runs in the current environment.";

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
  // One muted family (same saturation and lightness, hues from slate-blue through the brand mauve to rose).
  const HUES = [268, 214, 300, 196, 322, 252, 176, 284];
  const coverColor = (r) => {
    const h = HUES[(Number(r.num) - 1) % HUES.length];
    return `linear-gradient(160deg,hsl(${h} 26% 30%),hsl(${h} 28% 19%))`;
  };
  const paperPath = (key, lang = "en") => `/papers/${key}/${lang === "en" ? "" : lang + "/"}`;
  const doiOfRec = (r) => doiOf(r.key, prefix);
  const linkOf = (r) => (doiOfRec(r) ? `https://doi.org/${doiOfRec(r)}` : landingUrlOf(r.key, ORIGIN));
  const year = (r) => r.day.slice(0, 4);

  // ---- Citations ----
  /** "Reuse and citation must credit: ..." (CC BY 4.0 attribution as the journal specifies it). */
  const creditOf = (r) => `Reuse and citation must credit: ${PUBLISHER}, ${JOURNAL_TITLE} No. ${r.num}, ${linkOf(r)}, licensed under ${LICENSE.name}.`;
  const plainCite = (r) => `${PUBLISHER} (${year(r)}). ${r.title}. ${JOURNAL_TITLE}, No. ${r.num}. ${linkOf(r)}`;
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
    const inner = c.kind === "structure" && r.coverUrl ? `<img src="${r.coverUrl}" alt="Crystal structure of ${esc(c.formula)}" loading="lazy">`
      : c.kind === "fig" && r.figs.get(c.src) ? `<img class="c-fig" src="/fig/${r.figs.get(c.src).hash}.png" alt="" loading="lazy">`
      : c.kind === "diagram" ? diagramSvg(c.layout, r.comp)
      : `<span class="c-comp">${F(r.comp)}</span>`;
    return `<div class="${cls}"${style ? ` style="${style}"` : ""}>${inner}</div>`;
  };

  // ---- Cover card ----
  const arrow = `<svg width="19" height="8" viewBox="0 0 19 8" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M0.75 4H18M14.75 0.9L18 4L14.75 7.1"/></svg>`;
  const continuing = (s) => s.replace(/[.\u3002\s]+$/u, "") + "\u2026";
  const card = (r) => {
        const of = (g) => r.tags.filter((t) => t.group === g).map((t) => t.name).join("|");
    const hay = [r.title, ...Object.values(r.translations).map((t) => t.title), r.comp, r.num, `no.${r.num}`, ...r.tags.map((t) => t.name), ...r.keywords, r.brief].join(" ").toLowerCase();
    return `<a class="teo-cov${r.brief ? " flips" : ""}" href="${paperPath(r.key)}" data-hay="${esc(hay)}" data-field="${esc(of("field"))}" data-material="${esc(of("material"))}" data-node="${esc(of("node"))}" data-track="${esc(r.track || "")}">`
      + `<div class="f-in"><div class="f-face f-front" style="background:${coverColor(r)}">`
      + `<div class="c-top"><span>MatPlay Journal</span><span>No.${r.num}</span></div>`
      + coverImg(r)
      + `<div class="c-title">${F(r.title)}</div>`
      + `<div class="c-tags">${r.tags.map((t) => `<span class="c-tag">${esc(tagLabel(t))}</span>`).join("")}</div>`
      + `<div class="c-bot"><span>${r.date}</span><span>${r.reproduced ? "Reproduced" : ""}</span></div></div>`
      + (r.brief ? `<div class="f-face f-back" style="background:${coverColor(r)}" aria-hidden="true"><div class="c-top"><span>MatPlay Journal</span><span>No.${r.num}</span></div><p class="c-brief">${F(continuing(r.brief))}</p><span class="c-read">Read more ${arrow}</span></div>` : "")
      + `</div></a>`;
  };

  // ---- Page shell ----
  const shell = ({ title, description, path, lang = "en", head = "", body, nav = "" }) => `<!DOCTYPE html>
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
${head}<script>try{var t=localStorage.getItem("mpj-theme");if(t==="light")document.documentElement.classList.add("light")}catch(e){}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600&amp;display=swap">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3/dist/tabler-icons.min.css">
<link rel="stylesheet" href="${ctx.assets.css}">
<script src="${ctx.assets.js}" defer></script>
</head>
<body>
<header class="top"><div class="wrap">
${nav === "papers" ? "" : '<a class="brand" href="/"><img src="/matplay-logo.png" alt="" width="36" height="36"><span><em>MatPlay</em> Journal</span></a>'}
<button class="theme" type="button" data-theme-toggle aria-label="Light or dark theme"><i class="ti ti-moon"></i><i class="ti ti-sun"></i></button>
</div></header>
<main><div class="wrap">
${body}
</div></main>
<footer class="foot"><div class="wrap">
<div class="foot-grid">
<div class="foot-id"><a class="foot-brand" href="/"><img src="/matplay-logo.png" alt="" width="28" height="28"><span><em>MatPlay</em> Journal</span></a>
<p>Computational materials studies. Open access, free to read.</p></div>
<div><h4>Journal</h4><a href="/policies/"${nav === "policies" ? ' class="on"' : ""}>Policies</a><a href="/about/"${nav === "about" ? ' class="on"' : ""}>About</a><a href="/policies/#cite">How to cite</a><a href="/feed.xml">RSS</a></div>
<div><h4>License</h4><a href="${LICENSE.url}" rel="license">${LICENSE.name}</a><p>Reuse and citation must credit ${PUBLISHER}, ${JOURNAL_TITLE}, the paper's number and its DOI or URL.</p></div>
<div><h4>Publisher</h4><p>${PUBLISHER_FULL}<br>${PUBLISHER_ADDRESS}</p><a href="mailto:${config.CONTACT_EMAIL}">${config.CONTACT_EMAIL}</a></div>
</div>
<div class="foot-bar">&copy; ${new Date().getUTCFullYear()} ${PUBLISHER}. Papers, figures and PDFs are open access under ${LICENSE.name}.</div>
</div></footer>
</body>
</html>
`;

  // ---- Index ----
  const indexPage = (records) => {
    const uniq = (g) => [...new Set(records.flatMap((r) => r.tags.filter((t) => t.group === g).map((t) => t.name)))].sort((a, b) => a.localeCompare(b));
    const tracks = [...new Set(records.map((r) => r.track).filter(Boolean))].sort();
    const sel = (key, label, opts) => (opts.length ? `<select data-filter="${key}" aria-label="${label}"><option value="">${label}</option>${opts.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}</select>` : "");
    const issn = config.JOURNAL_ISSN ? `ISSN ${esc(config.JOURNAL_ISSN)}` : "ISSN pending";
    const body = `<div class="teo-mast"><img class="mast-logo" src="/matplay-logo.png" alt="" width="56" height="56"><b><em>MatPlay</em> Journal</b><span>${esc(TAGLINE)}</span></div>
<div class="strip"><span>Open access</span>${config.JOURNAL_ISSN ? `<span>${issn}</span>` : ""}</div>
<div class="tools">
<label class="teo-search"><i class="ti ti-search"></i><input id="q" type="search" placeholder="Search papers" aria-label="Search papers" autocomplete="off"></label>
${sel("field", "All fields", uniq("field"))}
${sel("material", "All materials", uniq("material"))}
${sel("node", "All calculations", uniq("node"))}
${sel("track", "All tracks", tracks)}
<button class="clear" id="clear" type="button" hidden>Clear</button>
<span class="count" id="count">${records.length} papers</span>
<span class="views" role="group" aria-label="View"><button type="button" data-view="grid" aria-label="Card view" title="Card view"><i class="ti ti-layout-grid"></i></button><button type="button" data-view="list" aria-label="List view" title="List view"><i class="ti ti-list"></i></button></span>
</div>
<div class="grid" id="papers">
${records.map(card).join("\n")}
</div>
<div class="teo-empty" id="empty" hidden>No papers match.</div>
<nav class="pager" id="pager" aria-label="Pages" hidden></nav>`;
    const head = `<meta property="og:type" content="website">\n`;
    return shell({ title: `${JOURNAL_TITLE}: computational materials studies`, description: DESCRIPTION, path: "/", head, body, nav: "papers" });
  };

  // ---- Paper ----
  const figHtml = (r, b) => {
    const f = r.figs.get(b.src);
    if (!f) return "";
    const wh = f.size ? ` width="${f.size.w}" height="${f.size.h}"` : "";
    return `<figure><img src="/fig/${f.hash}.png"${wh} alt="${esc(b.caption ? b.caption.slice(0, 160) : "Figure")}" loading="lazy">${b.caption ? `<figcaption>${F(b.caption)}</figcaption>` : ""}</figure>`;
  };
  const blockHtml = (r, b, refs) => {
    if (b.t === "h") return `<h3>${F(b.text)}</h3>`;
    if (b.t === "cap") return `<p class="cap">${F(b.text)}</p>`;
    if (b.t === "fig") return figHtml(r, b);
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

  const paperPage = (r, lang, related) => {
    const tr = lang === "en" ? null : r.translations[lang];
    const shown = tr || { title: r.title, sections: r.sections };
    const langs = LANG_ORDER.filter((l) => l === "en" || r.translations[l]);
    const doi = doiOfRec(r);
    const path = paperPath(r.key, lang);
    const secs = shown.sections.map((s, i) => ({ id: `sec-${i + 1}`, title: s.title, html: s.blocks.map((b) => blockHtml(r, b, isRefs(r.sections[i] || s))).join("\n") }));
    if (r.si.length || r.scope) {
      secs.push({
        id: "si", title: "Supplementary Information",
        html: `<div class="teo-si">${r.si.map((it) => `<figure><h3>${F(it.role)}</h3>${diagramSvg(it.layout, it.role)}${it.note ? `<figcaption class="si-note">${F(it.note)}</figcaption>` : ""}</figure>`).join("")}${r.scope ? `<p>${F(r.scope)}</p>` : ""}</div>`,
      });
    }
    const reproduce = `${APP}/apps?paper=${encodeURIComponent(r.key)}&reproduce=1`;
    const badges = [
      `<span class="badge oa"><i class="ti ti-lock-open"></i>Open access</span>`,
      r.track ? `<span class="badge">Track ${esc(r.track)}</span>` : "",
      r.reproduced ? `<span class="badge rep"><i class="ti ti-circle-check"></i>Reproduced</span>` : "",
      `<a class="badge" href="${LICENSE.url}" rel="license">${LICENSE.name}</a>`,
    ].join("");
    const notices = (ctx.notices[r.key] || []).map((n) => `<div class="notice"><b>Notice, ${esc(n.date)}.</b> ${F(n.text)}</div>`).join("");
    const main = `<div class="badges">${badges}</div>
<div class="teo-meta"><b>MATPLAY JOURNAL</b><span>No.${r.num}</span><span>Published ${r.date}</span></div>
<h1>${F(shown.title)}</h1>
<p class="byline">${PUBLISHER} <span style="color:var(--tx3)">(organization)</span> &middot; ${JOURNAL_TITLE} No.${r.num}</p>
${doi ? `<p class="doi">DOI <a href="https://doi.org/${esc(doi)}">https://doi.org/${esc(doi)}</a></p>` : ""}
<p class="teo-status"><b>${esc(disclosureOf(r))}</b> Computational results; no experimental validation.</p>
${notices}${tr ? `<div class="teo-mt" lang="${HTML_LANG[lang]}"><i class="ti ti-language" aria-hidden="true"></i><span>${esc(MT_NOTE[lang])} <a href="${paperPath(r.key)}" lang="en" style="color:var(--accent)">${esc(ORIGINAL_LINK[lang])}</a></span></div>` : ""}
<div class="teo-dtags">${r.tags.map((t) => `<a class="teo-hash" href="${tagHref(t)}">${esc(tagLabel(t))}</a>`).join("")}</div>
<article class="teo-body">
${secs.map((s) => `<section id="${s.id}"><h2>${F(s.title)}</h2>\n${s.html}</section>`).join("\n")}
</article>
${related.length ? `<div class="teo-rel" id="related"><h2>Related papers</h2><div class="grid">${related.map(card).join("")}</div></div>` : ""}`;
    const credit = creditOf(r);
    const side = `<aside class="teo-side">
${coverImg(r, "c-img", `background:${coverColor(r)};color:#fff`)}
<div class="acts">
${r.reproducible ? `<a class="mbtn primary" href="${esc(reproduce)}" target="_blank" rel="noopener"><i class="ti ti-player-play"></i>Reproduce in MatPlay<i class="ti ti-external-link ext"></i></a>` : ""}
${r.pdf ? `<a class="mbtn" href="/pdf/${r.pdf}.pdf" download="MatPlay-Journal-No${r.num}.pdf"><i class="ti ti-download"></i>PDF${tr ? ' <span style="opacity:.7">(English)</span>' : ""}</a>` : ""}
<details class="cite"><summary><i class="ti ti-quote"></i>Cite<i class="ti ti-chevron-down chev"></i></summary><div class="cite-in">
<div class="cite-h">Citation<button type="button" data-copy="cite-plain">Copy</button></div><pre class="plain" id="cite-plain">${esc(plainCite(r))}</pre>
<div class="cite-h">BibTeX<button type="button" data-copy="cite-bib">Copy</button></div><pre id="cite-bib">${esc(bibtexOf(r))}</pre>
<div class="cite-h">RIS<a href="/papers/${r.key}/cite.ris" download="MatPlay-Journal-No${r.num}.ris"><i class="ti ti-download"></i>Download</a></div>
</div></details>
${r.reproducible ? `<p class="env">${esc(ENV_NOTE)}</p>` : ""}
<p class="env">${esc(credit)}</p>
</div>
<div><div class="s-lbl">Language</div><div class="langs">${LANG_ORDER.map((l) => (l === lang ? `<span class="on" lang="${HTML_LANG[l]}">${LANG_LABEL[l]}</span>` : langs.includes(l) ? `<a href="${paperPath(r.key, l)}" lang="${HTML_LANG[l]}" hreflang="${HTML_LANG[l]}">${LANG_LABEL[l]}</a>` : `<span class="off" lang="${HTML_LANG[l]}" title="No translation">${LANG_LABEL[l]}</span>`)).join("")}</div></div>
<div class="toc-box"><div class="s-lbl">Contents</div><ul class="toc">${secs.map((s) => `<li><a href="#${s.id}">${F(s.title)}</a></li>`).join("")}${related.length ? `<li><a href="#related">Related papers</a></li>` : ""}</ul></div>
<div><div class="s-lbl">License</div><p class="lic">Open access under <a href="${LICENSE.url}" rel="license">${LICENSE.name}</a>. ${esc(credit)}</p></div>
${r.keywords.length ? `<div><div class="s-lbl">Keywords</div><div class="teo-kw">${r.keywords.map((k) => `<span>${F(k)}</span>`).join("")}</div></div>` : ""}
</aside>`;
    const alt = langs.map((l) => `<link rel="alternate" hreflang="${HTML_LANG[l]}" href="${ORIGIN}${paperPath(r.key, l)}">`).join("\n") + `\n<link rel="alternate" hreflang="x-default" href="${ORIGIN}${paperPath(r.key)}">\n`;
    const meta = lang === "en" ? citationMetaOf(r).map(([n, c]) => `<meta name="${n}" content="${esc(c)}">`).join("\n") + "\n" : "";
    const og = `<meta property="og:type" content="article">\n<meta property="article:published_time" content="${new Date(r.at).toISOString()}">\n`
      + (r.cover.kind === "fig" && r.figs.get(r.cover.src) ? `<meta property="og:image" content="${ORIGIN}/fig/${r.figs.get(r.cover.src).hash}.png">\n` : "");
    const body = `<a class="teo-back" href="/"><i class="ti ti-arrow-left"></i>All papers</a>
<div class="teo-det"><div>${main}</div>${side}</div>`;
    return shell({ title: `${shown.title} | ${JOURNAL_TITLE} No.${r.num}`, description: lang === "en" ? descriptionOf(r) : shown.title, path, lang, head: meta + alt + og, body, nav: "papers" });
  };

  // ---- Text pages ----
  const doc = (title, lead, inner, path, nav) => shell({ title: `${title} | ${JOURNAL_TITLE}`, description: lead, path, nav, body: `<div class="doc"><h1>${esc(title)}</h1><p class="lead">${esc(lead)}</p>${inner}</div>` });
  const mail = `<a href="mailto:${config.CONTACT_EMAIL}">${config.CONTACT_EMAIL}</a>`;
  const lic = `<a href="${LICENSE.url}" rel="license">${LICENSE.name}</a>`;

  const policiesPage = () => doc("Editorial and correction policy", "How MatPlay Journal papers are written, checked, published, corrected and licensed.", `
<h2 id="writing">How papers are written</h2>
<p>Every paper is written by MatPlay AI, the research agent of the MatPlay platform. It picks the topic, builds and runs the computational workflows in MatPlay, and writes the manuscript from their results. The papers report computational results only; no experimental validation is claimed unless a paper says so.</p>
<h2 id="checks">How papers are checked</h2>
<ul>
<li><b>Two independent reviews.</b> Before publication every paper passes two independent reviews of its methods, numbers, claims and references, and is revised until both pass.</li>
<li><b>Automated reproduction.</b> The paper's primary workflow is run again in MatPlay. A paper is marked <i>Reproduced</i> when the rerun gives the published numbers: deterministic values to the digits printed, molecular-dynamics values within the spread the paper states.</li>
<li>These checks are not peer review in the sense of a traditional journal, and the journal does not describe them as such.</li>
</ul>
<p>Each paper page links to its workflow (<i>Reproduce in MatPlay</i>), so anyone with a MatPlay account can run it again. ${esc(ENV_NOTE)}</p>
<h2 id="schedule">Publication</h2>
<p>One paper is published each day at 09:00 US Eastern time. A paper's number (No.) is its place in the order of publication. Each paper's address, <code>${ORIGIN}/papers/&lt;id&gt;/</code>, is permanent.</p>
<h2 id="corrections">Corrections</h2>
<ul>
<li>Published papers are not edited.</li>
<li>A problem found after publication is reported in a dated notice shown at the top of the paper's page; the paper itself stays as published.</li>
<li>DOIs, once registered, are never deleted or reused, and a paper's page is never removed.</li>
</ul>
<h2 id="translations">Translations</h2>
<p>Korean, Chinese, Japanese and German versions are machine translations. Numbers, formulas and citations are kept as in the original; the English original is the version of record.</p>
<h2 id="license">License and reuse</h2>
<p>All papers, figures, tables and PDFs are open access under the Creative Commons Attribution 4.0 International license (${lic}). Anyone may share and adapt them, for any purpose, provided the required credit is given.</p>
<p>The credit this journal requires under the license is: <b>&ldquo;${PUBLISHER}, ${JOURNAL_TITLE} No. &lt;number&gt;, &lt;DOI or paper URL&gt;, licensed under ${LICENSE.name}.&rdquo;</b> Each paper page shows this line filled in. Reuse of text, figures or tables without this credit is not permitted under the license.</p>
<h2 id="cite">How to cite</h2>
<p>Cite a paper with ${PUBLISHER} as author and publisher, ${JOURNAL_TITLE} as journal, the paper's number and its DOI (or its page address until a DOI is registered):</p>
<p><code>${PUBLISHER} (2026). &lt;Title&gt;. ${JOURNAL_TITLE}, No. &lt;number&gt;. https://doi.org/&lt;DOI&gt;</code></p>
<p>The <i>Cite</i> panel of each paper gives this citation, a BibTeX entry and an RIS file ready to import into a reference manager.</p>
<h2 id="contact">Contact</h2>
<p>Questions, error reports and permission requests: ${mail}.</p>`, "/policies/", "policies");

  const aboutPage = (count) => doc("About MatPlay Journal", TAGLINE + ".", `
<p>${JOURNAL_TITLE} publishes short computational materials studies: doping and substitution screens, electrolyte and cathode stability, band gaps and band structures, phonons, reaction energies, synthesis routes and benchmarks of the methods themselves. Each study is planned, run and written by MatPlay AI on <a href="${APP}">MatPlay</a>, astralQ's platform for materials computation, and is published only after two independent reviews; most are also reproduced automatically before publication (see the <a href="/policies/">policies</a>).</p>
<p>${count} papers are published so far, one a day. All are open access under ${lic}, with full text in English and machine translations in Korean, Chinese, Japanese and German, figures, references with DOI links, a PDF, and the workflow behind the results.</p>
<h2>Publisher</h2>
<p>${PUBLISHER_FULL}, ${PUBLISHER_ADDRESS}. ${config.JOURNAL_ISSN ? `ISSN ${esc(config.JOURNAL_ISSN)}.` : "ISSN application pending."}${prefix ? " DOIs are registered with Crossref." : ""}</p>
<h2>Indexing and feeds</h2>
<p>Paper pages carry Google Scholar citation metadata. New papers are listed in the <a href="/feed.xml">Atom feed</a> and the <a href="/sitemap.xml">sitemap</a>.</p>
<h2>Contact</h2>
<p>${mail}</p>`, "/about/", "about");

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
    const rows = [u(`${ORIGIN}/`, latest), u(`${ORIGIN}/policies/`), u(`${ORIGIN}/about/`)];
    for (const r of records) {
      const langs = LANG_ORDER.filter((l) => l === "en" || r.translations[l]);
      const alts = langs.map((l) => [HTML_LANG[l], ORIGIN + paperPath(r.key, l)]);
      for (const l of langs) rows.push(u(ORIGIN + paperPath(r.key, l), r.day, alts));
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join("\n")}\n</urlset>\n`;
  };
  const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;

  return { indexPage, paperPage, policiesPage, aboutPage, notFoundPage, feed, sitemap, robots, risOf, bibtexOf, plainCite, creditOf, citationMetaOf, descriptionOf, paperPath, card, F };
}
