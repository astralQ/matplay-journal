import { test } from "node:test";
import assert from "node:assert/strict";
import { doiOf, doiSuffixOf, landingUrlOf, refDoisOf, refParts, trimDoi } from "../src/doi.js";
import { loadConfig } from "../src/config.js";
import { referencesOf } from "../src/doi.js";
import { publishedRecords } from "../src/published.js";
import { moments } from "./helpers.js";

test("DOIs are off while the prefix is empty", () => {
  assert.equal(loadConfig().DOI_PREFIX, "");
  assert.equal(doiOf("72", ""), null);
});

test("doiOf: prefix/mpj.<key padded to three>", () => {
  assert.equal(doiSuffixOf("72"), "mpj.072");
  assert.equal(doiSuffixOf("5"), "mpj.005");
  assert.equal(doiOf("72", "10.99999"), "10.99999/mpj.072");
  assert.equal(doiOf("01", "10.99999"), "10.99999/mpj.001");
  assert.equal(doiOf("", "10.99999"), null);
  assert.equal(doiOf("../1", "10.99999"), null);
  assert.equal(landingUrlOf("72", "https://matplay-journal.astralq.com"), "https://matplay-journal.astralq.com/papers/72/");
});

test("DOIs are read out of references as the papers write them", () => {
  assert.deepEqual(refDoisOf("A, J. Nucl. Mater. 471 (2016) 208–213. doi:10.1016/j.jnucmat.2015.10.048"), ["10.1016/j.jnucmat.2015.10.048"]);
  assert.deepEqual(refDoisOf("Thin Solid Films 391 (2001) 69–80. doi:10.1016/S0040-6090(01)00938-5."), ["10.1016/S0040-6090(01)00938-5"]);
  assert.deepEqual(refDoisOf("x (see https://doi.org/10.1103/PhysRevB.54.11169)."), ["10.1103/PhysRevB.54.11169"]);
  assert.deepEqual(refDoisOf("DOI: 10.1021/acs.chemmater.5b04082; doi:10.1021/acs.chemmater.5b04082"), ["10.1021/acs.chemmater.5b04082"]);
  assert.deepEqual(refDoisOf("no identifier, 2019"), []);
  assert.equal(trimDoi("10.1/a(b)c)."), "10.1/a(b)c");
  const parts = refParts("Ref. doi:10.1234/xyz. More");
  assert.deepEqual(parts, [{ text: "Ref. " }, { doi: "10.1234/xyz", text: "doi:10.1234/xyz" }, { text: ". More" }]);
  assert.equal(parts.map((p) => p.text).join(""), "Ref. doi:10.1234/xyz. More");
});

test("every reference DOI in the published papers is a plausible DOI", async () => {
  const { app, ALL_OUT } = await moments();
  for (const r of publishedRecords(app, ALL_OUT)) {
    for (const ref of referencesOf(r)) for (const d of ref.dois) assert.match(d, /^10\.\d{4,9}\/[^\s]+[^\s.,;:]$/, `${r.key}: ${d}`);
  }
});
