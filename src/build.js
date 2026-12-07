// Builds the static site into dist/ from the papers published at `now`.
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadConfig } from "./config.js";
import { loadApp } from "./app.js";
import { hashOf, publishedRecords } from "./published.js";
import { LANG_ORDER, makeRenderer } from "./render.js";
import { pathToFileURL } from "node:url";
import { structureSvg } from "./structure.js";

const write = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};

/**
 * @param {{ appPath: string, now: number, out?: string, config?: any, app?: any }} o
 * @returns {Promise<{ out: string, now: number, papers: string[], pages: number, files: number }>}
 */
export async function build({ appPath, now, out = path.join(ROOT, "dist"), config = loadConfig(), app }) {
  app = app || (await loadApp(appPath));
  const records = publishedRecords(app, now);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  let files = 0, pages = 0;
  const put = (rel, data) => { write(path.join(out, rel), data); files++; };

  // Static assets, named by content so they can be cached for good.
  const css = fs.readFileSync(path.join(ROOT, "assets", "site.css"));
  const js = fs.readFileSync(path.join(ROOT, "assets", "site.js"));
  const assets = { css: `/assets/site.${hashOf(css).slice(0, 12)}.css`, js: `/assets/site.${hashOf(js).slice(0, 12)}.js` };
  put(assets.css, css);
  put(assets.js, js);
  put("matplay-logo.png", fs.readFileSync(path.join(ROOT, "assets", "matplay-logo.png")));
  if (fs.existsSync(app.favicon)) put("favicon.png", fs.readFileSync(app.favicon));

  // Covers, figures and PDFs of the published papers only.
  for (const r of records) {
    if (r.cover.kind === "structure") {
      // Preferred: the still drawn with the app's own engine (scripts/render-covers.js), by content hash.
      let png = null;
      try {
        const lib = await import(pathToFileURL(path.resolve(appPath, "web/lib/structure.ts")).href);
        const cif = lib.withBoundaryImages && lib.structureToCIF(lib.withBoundaryImages(r.cover.structure).st);
        const f = cif && path.join(ROOT, "assets", "covers", hashOf(cif).slice(0, 16) + ".png");
        if (f && fs.existsSync(f)) png = fs.readFileSync(f);
      } catch { /* fall back to the SVG drawing */ }
      if (png) { r.coverUrl = `/cover/${hashOf(png)}.png`; put(r.coverUrl, png); }
      const svg = png ? null : structureSvg(r.cover.structure);
      if (png) { /* done */ } else if (svg) { const h = hashOf(svg); r.coverUrl = `/cover/${h}.svg`; put(r.coverUrl, svg); }
      else r.cover = { kind: "comp" };
    }
    for (const f of r.figs.values()) put(`fig/${f.hash}.png`, f.bytes);
    if (r.pdf) {
      const src = path.join(app.pdfDir, `${r.pdf}.pdf`);
      if (fs.existsSync(src)) put(`pdf/${r.pdf}.pdf`, fs.readFileSync(src));
      else { console.warn(`warning: PDF missing for paper ${r.key}`); r.pdf = null; }
    }
  }

  const noticesFile = path.join(ROOT, "notices.json");
  const notices = fs.existsSync(noticesFile) ? JSON.parse(fs.readFileSync(noticesFile, "utf8")) : {};
  const versionsFile = path.join(ROOT, "versions.json");
  const versions = fs.existsSync(versionsFile) ? JSON.parse(fs.readFileSync(versionsFile, "utf8")) : {};
  const R = makeRenderer({ formulaText: app.formulaText, diagram: app.diagram, config, look: app.look, assets, notices, versions });

  put("index.html", R.indexPage(records)); pages++;
  const slim = records.map((r) => ({ no: r.key, num: r.num, date: r.date, tags: r.tags }));
  for (const r of records) {
    const related = app.relatedPapers(r.key, slim).map((x) => records.find((y) => y.key === x.no)).filter(Boolean);
    for (const lang of LANG_ORDER) {
      if (lang !== "en" && !r.translations[lang]) continue;
      put(path.join(R.paperPath(r.key, lang), "index.html"), R.paperPage(r, lang, related)); pages++;
    }
    put(`papers/${r.key}/cite.ris`, R.risOf(r));
    put(`papers/${r.key}/cite.bib`, R.bibtexOf(r));
  }
  put("policies/index.html", R.policiesPage()); pages++;
  put("404.html", R.notFoundPage()); pages++;
  put("feed.xml", R.feed(records, now));
  put("sitemap.xml", R.sitemap(records));
  put("robots.txt", R.robots());
  put("_headers", [
    "/assets/*", "  Cache-Control: public, max-age=31536000, immutable",
    "/fig/*", "  Cache-Control: public, max-age=31536000, immutable",
    "/cover/*", "  Cache-Control: public, max-age=31536000, immutable",
    "/pdf/*", "  Cache-Control: public, max-age=86400",
    "/papers/*/cite.ris", "  Content-Type: application/x-research-info-systems; charset=utf-8",
    "/papers/*/cite.bib", "  Content-Type: application/x-bibtex; charset=utf-8",
    "/*", "  X-Content-Type-Options: nosniff", "  Referrer-Policy: strict-origin-when-cross-origin", "",
  ].join("\n"));

  const info = { now, nowIso: new Date(now).toISOString(), papers: records.map((r) => r.key), out };
  write(path.join(ROOT, ".build", "last-build.json"), JSON.stringify(info, null, 2));
  return { out, now, papers: info.papers, pages, files };
}
