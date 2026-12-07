import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "../src/build.js";
import { checkGate } from "../src/gate.js";
import { publishedKeys } from "../src/published.js";
import { structureSvg } from "../src/structure.js";
import { config, moments } from "./helpers.js";

const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `mpj-${name}-`));
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");

test("a build before the last slot carries nothing of the last paper; the gate check passes", async () => {
  const { app, LAST, BEFORE_LAST, UNLISTED } = await moments();
  const out = tmp("before");
  const r = await build({ app, appPath: app.root, now: BEFORE_LAST, out, config: config() });
  assert.ok(!r.papers.includes(LAST));
  assert.ok(UNLISTED && !r.papers.includes(UNLISTED));
  assert.deepEqual(r.papers.slice().sort(), publishedKeys(app, BEFORE_LAST).slice().sort());
  assert.ok(!fs.existsSync(path.join(out, "papers", LAST)));
  assert.ok(!read(out, "index.html").includes(app.textOf.get(LAST).title));
  assert.ok(!read(out, "sitemap.xml").includes(`/papers/${LAST}/`));
  assert.ok(!fs.readdirSync(path.join(out, "pdf")).includes(`${app.pdfs[LAST]}.pdf`));
  const g = checkGate({ app, now: BEFORE_LAST, dir: out });
  assert.deepEqual(g.problems, []);
  fs.rmSync(out, { recursive: true, force: true });
});

test("at its slot the paper is out, and the gate check of an earlier instant catches it", async () => {
  const { app, LAST, ALL_OUT, BEFORE_LAST } = await moments();
  const out = tmp("after");
  const r = await build({ app, appPath: app.root, now: ALL_OUT, out, config: config() });
  assert.ok(r.papers.includes(LAST));
  const num = app.catalog.displayNo(app.catalog.slotOf(LAST));
  const page = read(out, `papers/${LAST}/index.html`);
  assert.ok(page.includes(`No.${num}`));
  assert.deepEqual(checkGate({ app, now: ALL_OUT, dir: out }).problems, []);
  const leak = checkGate({ app, now: BEFORE_LAST, dir: out });
  assert.equal(leak.ok, false);
  assert.ok(leak.problems.some((p) => p.includes(`papers/${LAST}/index.html: page of unpublished paper ${LAST}`)));
  assert.ok(leak.problems.some((p) => /PDF not of a published paper/.test(p)));
  fs.rmSync(out, { recursive: true, force: true });
});

test("paper page: metadata, citation formats, credit, disclosure, links", async () => {
  const { app, ALL_OUT } = await moments();
  const out = tmp("page");
  await build({ app, appPath: app.root, now: ALL_OUT, out, config: config() });
  const html = read(out, "papers/72/index.html");
  const meta = Object.fromEntries([...html.matchAll(/<meta name="(citation_[a-z_]+)" content="([^"]*)">/g)].map((m) => [m[1], m[2]]));
  assert.equal(meta.citation_author, "astralQ");
  assert.equal(meta.citation_journal_title, "MatPlay Journal");
  assert.equal(meta.citation_publisher, "astralQ");
  assert.equal(meta.citation_publication_date, "2026/12/20");
  assert.equal(meta.citation_pdf_url, `https://matplay-journal.astralq.com/pdf/${app.pdfs["72"]}.pdf`);
  assert.equal(meta.citation_abstract_html_url, "https://matplay-journal.astralq.com/papers/72/");
  assert.equal(meta.citation_language, "en");
  assert.equal("citation_doi" in meta, false, "no DOI while the prefix is empty");
  assert.match(html, /<link rel="canonical" href="https:\/\/matplay-journal\.astralq\.com\/papers\/72\/">/);
  assert.match(html, /Written by MatPlay AI and checked by automated reproduction and two independent reviews\./);
  assert.doesNotMatch(html.replace(/<meta[^>]*>/g, ""), /peer review(?!\s+in the sense)/i);
  assert.match(html, /https:\/\/matplay\.astralq\.com\/apps\?paper=72&amp;reproduce=1/);
  assert.match(html, /astralQ \(2026\)\. .*\. MatPlay Journal, No\. 65\. https:\/\/matplay-journal\.astralq\.com\/papers\/72\//);
  assert.match(html, /Please credit the source when you cite or reuse this paper \(CC BY 4\.0\)/);
  assert.match(html, /href="\/papers\/72\/cite\.bib"/);
  assert.match(html, /href="\/papers\/72\/cite\.ris"/);
  const bib = read(out, "papers/72/cite.bib");
  assert.match(bib, /author {4}= \{\{astralQ\}\}/);
  assert.match(bib, /journal {3}= \{MatPlay Journal\}/);
  assert.doesNotMatch(html, /Scope of experiments.*workflow id|run id/i);
  const ris = read(out, "papers/72/cite.ris");
  assert.match(ris, /^TY {2}- JOUR\r\n/);
  assert.match(ris, /AU {2}- astralQ/);
  assert.match(ris, /JO {2}- MatPlay Journal/);
  assert.match(ris, /ER {2}- \r\n$/);
  assert.ok(fs.existsSync(path.join(out, "papers/72/ko/index.html")));
  assert.doesNotMatch(read(out, "papers/72/ko/index.html"), /citation_title/, "citation tags on the English original only");
  // With a DOI prefix the DOI is shown and cited.
  const out2 = tmp("doi");
  await build({ app, appPath: app.root, now: ALL_OUT, out: out2, config: config({ DOI_PREFIX: "10.99999" }) });
  const h2 = read(out2, "papers/72/index.html");
  assert.match(h2, /<meta name="citation_doi" content="10\.99999\/mpj\.072">/);
  assert.match(h2, /https:\/\/doi\.org\/10\.99999\/mpj\.072/);
  assert.match(read(out2, "papers/72/cite.bib"), /doi {7}= \{10\.99999\/mpj\.072\}/);
  for (const d of [out, out2]) fs.rmSync(d, { recursive: true, force: true });
});

test("structure covers draw every atom as a sphere", async () => {
  const st = { lattice: { matrix: [[4, 0, 0], [0, 4, 0], [0, 0, 4]] }, sites: [{ species: [{ element: "Na" }], abc: [0, 0, 0] }, { species: [{ element: "Cl" }], abc: [0.5, 0.5, 0.5] }] };
  const svg = structureSvg(st);
  assert.equal((svg.match(/<circle /g) || []).length, 9, "a corner atom repeats on the 8 corners");
  assert.equal(structureSvg({ sites: [] }), null);
});
