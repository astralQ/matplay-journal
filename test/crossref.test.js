import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDepositXml, crossrefConfig, depositRecordOf, dueKeys, runDeposit, xmlEscape, CROSSREF_DEPOSIT_URL } from "../src/crossref.js";
import { publishedRecords } from "../src/published.js";
import { config, moments } from "./helpers.js";

const P = "10.99999";
const ORIGIN = "https://matplay-journal.astralq.com";

// Minimal well-formedness check: balanced tags, no stray "<" or "&" in text.
function assertWellFormed(xml) {
  const body = xml.replace(/^<\?xml[^?]*\?>\s*/, "");
  const stack = [];
  const re = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g;
  let at = 0, m;
  while ((m = re.exec(body))) {
    const text = body.slice(at, m.index);
    assert.doesNotMatch(text, /<|>/, `stray bracket near ${text.slice(0, 40)}`);
    assert.doesNotMatch(text, /&(?!(amp|lt|gt|quot|apos);)/, "unescaped &");
    if (m[1]) assert.equal(stack.pop(), m[2], `closing ${m[2]}`);
    else if (!m[4]) stack.push(m[2]);
    at = re.lastIndex;
  }
  assert.equal(body.slice(at).trim(), "");
  assert.deepEqual(stack, []);
}

const rec = (over = {}) => ({ key: "72", doi: "10.99999/mpj.072", title: "Al & <TiN> \"barriers\"", day: "2026-12-20", abstract: "First para.\n\nSecond < para & more.", url: `${ORIGIN}/papers/72/`, citations: [{ key: "ref1", doi: "10.1016/S0040-6090(01)00938-5", text: "Chun et al. <b>x</b> & y" }], ...over });

test("deposit XML: schema 5.3.1, the journal and article fields, escaped", () => {
  const xml = buildDepositXml([rec(), rec({ key: "01", doi: "10.99999/mpj.001", title: "Second", citations: [], abstract: "" })], { batchId: "mpj-1", timestamp: 1765000000000, email: "doi@example.com", journalUrl: `${ORIGIN}/` });
  assertWellFormed(xml);
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<doi_batch version="5\.3\.1" xmlns="http:\/\/www\.crossref\.org\/schema\/5\.3\.1"/);
  assert.match(xml, /<doi_batch_id>mpj-1<\/doi_batch_id>/);
  assert.match(xml, /<timestamp>1765000000000<\/timestamp>/);
  assert.match(xml, /<email_address>doi@example\.com<\/email_address>/);
  assert.match(xml, /<journal_metadata language="en">\n<full_title>MatPlay Journal<\/full_title>\n<\/journal_metadata>/, "no ISSN unless configured");
  assert.equal((xml.match(/<journal_article /g) || []).length, 2);
  assert.match(xml, /<title>Al &amp; &lt;TiN&gt; &quot;barriers&quot;<\/title>/);
  assert.match(xml, /<organization sequence="first" contributor_role="author">astralQ<\/organization>/);
  assert.match(xml, /<jats:abstract><jats:p>First para\.<\/jats:p><jats:p>Second &lt; para &amp; more\.<\/jats:p><\/jats:abstract>/);
  assert.match(xml, /<publication_date media_type="online"><month>12<\/month><day>20<\/day><year>2026<\/year><\/publication_date>/);
  assert.match(xml, /<doi_data><doi>10\.99999\/mpj\.072<\/doi><resource>https:\/\/matplay-journal\.astralq\.com\/papers\/72\/<\/resource><\/doi_data>/);
  assert.match(xml, /<citation key="ref1"><doi>10\.1016\/S0040-6090\(01\)00938-5<\/doi><unstructured_citation>Chun et al\. &lt;b&gt;x&lt;\/b&gt; &amp; y<\/unstructured_citation><\/citation>/);
  const a = xml.slice(xml.indexOf("<journal_article"), xml.indexOf("</journal_article>"));
  const order = ["<titles>", "<contributors>", "<jats:abstract>", "<publication_date", "<doi_data>", "<citation_list>"].map((t) => a.indexOf(t));
  assert.deepEqual(order, order.slice().sort((x, y) => x - y));
  const second = xml.slice(xml.lastIndexOf("<journal_article"));
  assert.doesNotMatch(second, /<citation_list>|<jats:abstract>/, "empty parts are left out");
  const withIssn = buildDepositXml([rec()], { batchId: "b", timestamp: 1, email: "e@x", issn: "1234-5678", journalUrl: `${ORIGIN}/` });
  assert.match(withIssn, /<issn media_type="electronic">1234-5678<\/issn>/);
  assertWellFormed(withIssn);
  assert.throws(() => buildDepositXml([], { batchId: "b", timestamp: 1, email: "e", journalUrl: "" }));
  assert.equal(xmlEscape("a\u0001b<"), "ab&lt;");
});

test("deposit records come from published papers, citations from references with DOIs", async () => {
  const { app, ALL_OUT } = await moments();
  const r72 = publishedRecords(app, ALL_OUT).find((r) => r.key === "72");
  assert.equal(depositRecordOf(r72, { prefix: "", origin: ORIGIN }), null, "no prefix, no record");
  const r = depositRecordOf(r72, { prefix: P, origin: ORIGIN });
  assert.equal(r.doi, "10.99999/mpj.072");
  assert.equal(r.url, `${ORIGIN}/papers/72/`);
  assert.equal(r.day, "2026-12-20");
  assert.ok(r.abstract.length > 200);
  assert.ok(r.citations.length > 0 && r.citations.every((c) => /^10\./.test(c.doi)));
  assertWellFormed(buildDepositXml([r], { batchId: "x", timestamp: 1, email: "e@x", journalUrl: `${ORIGIN}/` }));
});

test("dueKeys: papers published in the last three days, every published paper with all", async () => {
  const { app, ALL_OUT, BEFORE_LAST, LAST } = await moments();
  const recs = publishedRecords(app, BEFORE_LAST);
  const due = dueKeys(recs, BEFORE_LAST);
  assert.equal(due.length, 3);
  assert.ok(!due.includes(LAST));
  assert.deepEqual(dueKeys(recs, BEFORE_LAST, { all: true }), recs.slice().reverse().map((r) => r.key));
  assert.deepEqual(dueKeys(publishedRecords(app, ALL_OUT), ALL_OUT).at(-1), LAST);
});

test("deposits are a no-op until the prefix, the email and both secrets are set", async () => {
  const secrets = { CROSSREF_USERNAME: "u", CROSSREF_PASSWORD: "p" };
  assert.equal(crossrefConfig(config(), secrets), null, "as shipped: no prefix, no email");
  assert.equal(crossrefConfig(config({ DOI_PREFIX: P, DEPOSITOR_EMAIL: "e@x" }), {}), null, "no secrets");
  assert.equal(crossrefConfig(config({ DOI_PREFIX: P, DEPOSITOR_EMAIL: "e@x" }), { CROSSREF_USERNAME: "u" }), null, "one secret");
  assert.equal(crossrefConfig(config({ DOI_PREFIX: P, DEPOSITOR_EMAIL: "" }), secrets), null, "no email");
  assert.ok(crossrefConfig(config({ DOI_PREFIX: P, DEPOSITOR_EMAIL: "e@x" }), secrets));
  let fetched = 0;
  const r = await runDeposit({ cfg: null, records: [], fetch: async () => { fetched++; return new Response("SUCCESS"); } });
  assert.deepEqual(r, { configured: false, deposited: [] });
  assert.equal(fetched, 0);
});

test("a configured deposit sends the due papers in one upload and reports failures", async () => {
  const { app, ALL_OUT } = await moments();
  const records = publishedRecords(app, ALL_OUT);
  const cfg = crossrefConfig(config({ DOI_PREFIX: P, DEPOSITOR_EMAIL: "doi@example.com" }), { CROSSREF_USERNAME: "user", CROSSREF_PASSWORD: "pass" });
  const sent = [];
  const ok = async (url, init) => { sent.push({ url, form: init.body }); return new Response("<html>SUCCESS</html>"); };
  const r = await runDeposit({ cfg, records, now: ALL_OUT, fetch: ok });
  assert.deepEqual(r.deposited, dueKeys(records, ALL_OUT));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, CROSSREF_DEPOSIT_URL);
  assert.equal(sent[0].form.get("operation"), "doMDUpload");
  assert.equal(sent[0].form.get("login_id"), "user");
  const xml = await sent[0].form.get("fname").text();
  assert.match(xml, new RegExp(`mpj\\.${r.deposited[0].padStart(3, "0")}`));
  const bad = await runDeposit({ cfg, records, now: ALL_OUT, fetch: async () => new Response("FAILURE: bad", { status: 200 }) });
  assert.deepEqual(bad.deposited, []);
  assert.equal(bad.errors.length, 1);
  const all = await runDeposit({ cfg, records, now: ALL_OUT, all: true, dryRun: true });
  assert.equal(all.keys.length, records.length);
  assert.equal(all.xml.length, Math.ceil(records.length / 25));
});
