// Reads the MatPlay app repository (read only): the Journal catalog, the papers' text and
// translations, figures, cover structures, workflow templates and PDFs, as the app keeps them in
// web/lib/journal. Everything here is the full source, published or not; src/published.js is the
// only place that turns it into what a build may use.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const LANGS = ["ko", "zh", "ja"];

/** A constant literal from an app source file (`const NAME = <JSON>` or `new Set(<JSON array>)`). */
export function constOf(src, name, fallback) {
  const m = new RegExp(String.raw`const\s+${name}\s*(?::[^=]+)?=\s*(new Set\()?`).exec(src);
  if (!m) return fallback;
  let i = m.index + m[0].length;
  const open = src[i];
  const close = open === "[" ? "]" : open === "{" ? "}" : null;
  if (!close) return fallback;
  let depth = 0, j = i;
  for (; j < src.length; j++) {
    if (src[j] === open) depth++;
    else if (src[j] === close && --depth === 0) break;
  }
  try {
    const lit = src.slice(i, j + 1).replace(/,\s*([\]}])/g, "$1");
    const v = JSON.parse(lit);
    return m[1] ? new Set(v) : v;
  } catch {
    return fallback;
  }
}

/**
 * @param {string} appRoot  the app repository's root (it holds web/)
 */
export async function loadApp(appRoot) {
  const web = path.join(appRoot, "web");
  const lib = path.join(web, "lib");
  if (!fs.existsSync(path.join(lib, "journal", "catalog.ts"))) throw new Error(`not a MatPlay app checkout: ${appRoot}`);
  const imp = (rel) => import(pathToFileURL(path.join(lib, rel)).href);
  const [catalog, papers, ko, zh, ja, de, briefs, figs, structures, templates, verification, pdfs, diagram, formula, retired, archive] = await Promise.all([
    imp("journal/catalog.ts"), imp("journal/papers.js"),
    imp("journal/papers_ko.js"), imp("journal/papers_zh.js"), imp("journal/papers_ja.js"), imp("journal/papers_de.js"),
    imp("journal/briefs.js"), imp("journal/figs.js"), imp("journal/structures.js"), imp("journal/templates.js"),
    imp("journal/verification.js"), imp("journal/pdfs.js"), imp("journal/diagram.js"), imp("journal/formulaText.ts"),
    imp("retiredNodes.ts"), imp("journal/archive.ts"),
  ]);
  const stLib = await imp("structure.ts");
  // Cover choices and colours as the app makes them (lib/journal/api.js, TeoView.tsx), read from
  // its source so the two stay in step.
  const apiSrc = fs.readFileSync(path.join(lib, "journal", "api.js"), "utf8");
  const teoFile = path.join(web, "app", "(app)", "apps", "TeoView.tsx");
  const teoSrc = fs.existsSync(teoFile) ? fs.readFileSync(teoFile, "utf8") : "";
  const look = {
    COVER_FIG: constOf(apiSrc, "COVER_FIG", { "05": 2 }),
    COVER_DIAGRAM: constOf(apiSrc, "COVER_DIAGRAM", new Set()),
    COVER: constOf(teoSrc, "COVER", ["#3E5A73", "#2F5D5A", "#8A4B3A", "#5B5E3C", "#26324A", "#8C6B2E", "#4A3F52", "#45573F"]),
    COVER_KEPT: constOf(teoSrc, "COVER_KEPT", new Set()),
    COVER_LIGHT: constOf(teoSrc, "COVER_LIGHT", ["#5E86A6", "#4F8C86", "#A8705A", "#7F8A55", "#6A78AE", "#A88A50", "#8A7299", "#62905E", "#A0667E", "#4E8AA0"]),
  };
  const textOf = new Map(papers.PAPERS.map((p) => [p.no, p]));
  return {
    root: appRoot,
    catalog,
    textOf,
    translations: { ko: ko.PAPERS_KO, zh: zh.PAPERS_ZH, ja: ja.PAPERS_JA, de: de.PAPERS_DE },
    briefs: briefs.BRIEFS,
    figs: figs.FIGS,
    structures: structures.STRUCTURES,
    templates: templates.TEMPLATES,
    reproduced: verification.REPRODUCED,
    pdfs: pdfs.PDFS,
    pdfDir: path.join(web, "public", "journal", "pdf"),
    favicon: path.join(web, "public", "matplay-square.png"),
    diagram,
    formulaText: formula.formulaText,
    // A structure cover as the browser draws it with 3Dmol, exactly as the app's cover stills: the
    // app's CIF (boundary images included) and the elements present.
    coverData: (st) => {
      if (!st) return null;
      const cif = stLib.structureToCIF(stLib.withBoundaryImages(st).st);
      if (!cif) return null;
      const els = [...new Set((st.sites || []).flatMap((s) => (s.species || []).map((sp) => sp.element || "")).filter(Boolean))];
      return JSON.stringify({ cif, els });
    },
    isRetiredKind: retired.isRetiredKind,
    relatedPapers: archive.relatedPapers,
    look,
  };
}
