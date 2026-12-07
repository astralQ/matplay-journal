// MatPlay Journal DOIs. A paper's DOI is `<prefix>/mpj.<key>` with the paper's data key padded to
// three digits (paper "72" is mpj.072), never its displayed number. While DOI_PREFIX
// (journal.config.json) is empty no DOI is shown and nothing is deposited. A DOI, once deposited, is
// never deleted or reused.

/** "mpj.072" for paper "72". */
export const doiSuffixOf = (key) => `mpj.${String(key).padStart(3, "0")}`;

/**
 * The paper's DOI, or null while the prefix is empty. Callers pass only published papers (the
 * build never sees any other).
 */
export function doiOf(key, prefix) {
  if (!prefix || !/^\d+$/.test(String(key ?? ""))) return null;
  return `${prefix}/${doiSuffixOf(key)}`;
}

/** The paper's page: what its DOI resolves to. */
export const landingUrlOf = (key, origin) => `${origin}/papers/${key}/`;

// DOIs inside a reference as written in the papers: "doi:10.x/y", "DOI: 10.x/y" or
// "https://doi.org/10.x/y". Trailing punctuation of the sentence is not part of the DOI; a closing
// parenthesis is kept only when the DOI opened one, as in 10.1016/S0040-6090(01)00938-5.
const DOI_RE = /(?:https?:\/\/(?:dx\.)?doi\.org\/|\bdoi:?\s*)(10\.\d{4,9}\/\S+)/gi;
export function trimDoi(raw) {
  let d = String(raw);
  for (;;) {
    const t = d.replace(/[.,;:]+$/, "");
    const open = (t.match(/\(/g) || []).length, close = (t.match(/\)/g) || []).length;
    const u = t.endsWith(")") && close > open ? t.slice(0, -1) : t;
    if (u === d) return d;
    d = u;
  }
}
/** Every DOI cited in a reference's text, in order, without repeats. */
export function refDoisOf(text) {
  const out = [];
  for (const m of String(text ?? "").matchAll(DOI_RE)) {
    const d = trimDoi(m[1]);
    if (!out.includes(d)) out.push(d);
  }
  return out;
}
/** The text split around its DOIs: [{ text }] and [{ doi, text }] parts, for linking. */
export function refParts(text) {
  const s = String(text ?? "");
  const out = [];
  let at = 0;
  for (const m of s.matchAll(DOI_RE)) {
    const doi = trimDoi(m[1]);
    const end = m.index + m[0].length - (m[1].length - doi.length);
    if (m.index > at) out.push({ text: s.slice(at, m.index) });
    out.push({ doi, text: s.slice(m.index, end) });
    at = end;
  }
  if (at < s.length) out.push({ text: s.slice(at) });
  return out;
}

const isAbstract = (s) => /^abstract$/i.test((s.title || "").trim());
const isRefs = (s) => /^references/i.test((s.title || "").trim());

/** The abstract's paragraphs joined by blank lines. */
export const abstractOf = (rec) => {
  const a = rec.sections.find(isAbstract);
  return a ? a.blocks.filter((b) => b.t === "p").map((b) => b.text).join("\n\n") : "";
};
/** The references, each with the DOIs it cites. */
export const referencesOf = (rec) => {
  const r = rec.sections.find(isRefs);
  return r ? r.blocks.filter((b) => b.t === "p").map((b) => ({ text: b.text, dois: refDoisOf(b.text) })) : [];
};
export { isAbstract, isRefs };
