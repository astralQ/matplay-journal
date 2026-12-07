// Crystal-structure covers drawn at build time as static SVG: ball-and-stick, element colours of
// the app's structure viewer (Jmol/CPK), the same three-quarter tilt as the app's cover stills
// (20 degrees about x, then -30 about y), atoms on cell faces repeated on the opposite face, no
// cell box. Bonds join atoms closer than the sum of their covalent radii plus 0.25 A.

export const ELCOL = {
  H: 0xffffff, He: 0xd9ffff, Li: 0xcc80ff, Be: 0xc2ff00, B: 0xffb5b5, C: 0x909090, N: 0x3050f8,
  O: 0xff0d0d, F: 0x90e050, Ne: 0xb3e3f5, Na: 0xab5cf2, Mg: 0x8aff00, Al: 0xbfa6a6, Si: 0xf0c8a0,
  P: 0xff8000, S: 0xffff30, Cl: 0x1ff01f, Ar: 0x80d1e3, K: 0x8f40d4, Ca: 0x3dff00, Sc: 0xe6e6e6,
  Ti: 0xbfc2c7, V: 0xa6a6ab, Cr: 0x8a99c7, Mn: 0x9c7ac7, Fe: 0xe06633, Co: 0xf090a0, Ni: 0x50d050,
  Cu: 0xc88033, Zn: 0x7d80b0, Ga: 0xc28f8f, Ge: 0x668f8f, As: 0xbd80e3, Se: 0xffa100, Br: 0xa62929,
  Kr: 0x5cb8d1, Rb: 0x702eb0, Sr: 0x00ff00, Y: 0x94ffff, Zr: 0x94e0e0, Nb: 0x73c2c9, Mo: 0x54b5b5,
  Tc: 0x3b9e9e, Ru: 0x248f8f, Rh: 0x0a7d8c, Pd: 0x006985, Ag: 0xc0c0c0, Cd: 0xffd98f, In: 0xa67573,
  Sn: 0x668080, Sb: 0x9e63b5, Te: 0xd47a00, I: 0x940094, Xe: 0x429eb0, Cs: 0x57178f, Ba: 0x00c900,
  La: 0x70d4ff, Ce: 0xffffc7, Pr: 0xd9ffc7, Nd: 0xc7ffc7, Pm: 0xa3ffc7, Sm: 0x8fffc7, Eu: 0x61ffc7,
  Gd: 0x45ffc7, Tb: 0x30ffc7, Dy: 0x1fffc7, Ho: 0x00ff9c, Er: 0x00e675, Tm: 0x00d452, Yb: 0x00bf38,
  Lu: 0x00ab24, Hf: 0x4dc2ff, Ta: 0x4da6ff, W: 0x2194d6, Re: 0x267dab, Os: 0x266696, Ir: 0x175487,
  Pt: 0xd0d0e0, Au: 0xffd123, Hg: 0xb8b8d0, Tl: 0xa6544d, Pb: 0x575961, Bi: 0x9e4fb5, Po: 0xab5c00,
  At: 0x754f45, Rn: 0x428296, Fr: 0x420066, Ra: 0x007d00, Ac: 0x70abfa, Th: 0x00baff, Pa: 0x00a1ff,
  U: 0x008fff, Np: 0x0080ff, Pu: 0x006bff,
};
// Van der Waals radii (A), for the sphere size (0.34 of it, as the app's covers).
const VDW = {
  H: 1.2, Li: 1.82, Be: 1.53, B: 1.92, C: 1.7, N: 1.55, O: 1.52, F: 1.47, Na: 2.27, Mg: 1.73, Al: 1.84, Si: 2.1, P: 1.8, S: 1.8,
  Cl: 1.75, K: 2.75, Ca: 2.31, Sc: 2.11, Ti: 2.0, V: 2.0, Cr: 2.0, Mn: 2.0, Fe: 2.0, Co: 2.0, Ni: 1.63, Cu: 1.4, Zn: 1.39, Ga: 1.87,
  Ge: 2.11, As: 1.85, Se: 1.9, Br: 1.85, Rb: 3.03, Sr: 2.49, Y: 2.0, Zr: 2.0, Nb: 2.0, Mo: 2.0, Ag: 1.72, Cd: 1.58, In: 1.93,
  Sn: 2.17, Sb: 2.06, Te: 2.06, I: 1.98, Cs: 3.43, Ba: 2.68, La: 2.0, Hf: 2.0, Ta: 2.0, W: 2.0, Pt: 1.75, Au: 1.66, Hg: 1.55,
  Tl: 1.96, Pb: 2.02, Bi: 2.07,
};
// Covalent radii (A), for bonding.
const COV = {
  H: 0.31, Li: 1.28, Be: 0.96, B: 0.84, C: 0.76, N: 0.71, O: 0.66, F: 0.57, Na: 1.66, Mg: 1.41, Al: 1.21, Si: 1.11, P: 1.07,
  S: 1.05, Cl: 1.02, K: 2.03, Ca: 1.76, Sc: 1.7, Ti: 1.6, V: 1.53, Cr: 1.39, Mn: 1.39, Fe: 1.32, Co: 1.26, Ni: 1.24, Cu: 1.32,
  Zn: 1.22, Ga: 1.22, Ge: 1.2, As: 1.19, Se: 1.2, Br: 1.2, Rb: 2.2, Sr: 1.95, Y: 1.9, Zr: 1.75, Nb: 1.64, Mo: 1.54, Ru: 1.46,
  Rh: 1.42, Pd: 1.39, Ag: 1.45, Cd: 1.44, In: 1.42, Sn: 1.39, Sb: 1.39, Te: 1.38, I: 1.39, Cs: 2.44, Ba: 2.15, La: 2.07,
  Ce: 2.04, Hf: 1.75, Ta: 1.7, W: 1.62, Re: 1.51, Os: 1.44, Ir: 1.41, Pt: 1.36, Au: 1.36, Hg: 1.32, Tl: 1.45, Pb: 1.46, Bi: 1.48,
};

const sym = (el) => {
  const k = String(el || "").trim().replace(/[^A-Za-z]/g, "");
  return k ? k[0].toUpperCase() + k.slice(1).toLowerCase() : "";
};
const colorOf = (el) => (ELCOL[el] === undefined ? 0xc8c8c8 : ELCOL[el]);
const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const mix = (n, to, t) => {
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const o = c.map((v) => Math.round(v + (to - v) * t));
  return (o[0] << 16) | (o[1] << 8) | o[2];
};

function inv3(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (!det) return null;
  return [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ];
}

/** Atoms (element, cartesian) with boundary images, as the app draws them (withBoundaryImages). */
export function atomsOf(st, eps = 0.02) {
  const L = st?.lattice?.matrix;
  const inv = L ? inv3(L) : null;
  const out = [];
  for (const s of st?.sites || []) {
    const el = sym((s.species && s.species[0] && s.species[0].element) || s.label || "");
    let f = Array.isArray(s.abc) && s.abc.length >= 3 ? s.abc.slice(0, 3).map(Number) : null;
    if (!f && Array.isArray(s.xyz) && inv) {
      const [x, y, z] = s.xyz;
      f = [0, 1, 2].map((k) => x * inv[0][k] + y * inv[1][k] + z * inv[2][k]);
    }
    if (!f || !L) {
      if (Array.isArray(s.xyz)) out.push({ el, p: s.xyz.map(Number) });
      continue;
    }
    const opts = f.map((v) => { const d = v - Math.round(v); return Math.abs(d) < eps ? [d, d + 1] : [v]; });
    for (const a of opts[0]) for (const b of opts[1]) for (const c of opts[2]) {
      out.push({ el, p: [0, 1, 2].map((k) => a * L[0][k] + b * L[1][k] + c * L[2][k]) });
    }
  }
  return out;
}

const r2 = (v) => Math.round(v * 100) / 100;

/**
 * The structure as a standalone SVG (transparent background), or null when it has no atoms.
 * @param {{ lattice?: { matrix: number[][] }, sites: any[] }} st
 */
export function structureSvg(st, { W = 520, H = 380 } = {}) {
  const atoms = atomsOf(st);
  if (!atoms.length) return null;
  const n = atoms.length;
  const cen = [0, 1, 2].map((k) => atoms.reduce((s, a) => s + a.p[k], 0) / n);
  // Rotation: 20 deg about x, then -30 deg about y (screen axes; z towards the viewer).
  const ax = (20 * Math.PI) / 180, ay = (-30 * Math.PI) / 180;
  const rot = ([x, y, z]) => {
    const y1 = y * Math.cos(ax) - z * Math.sin(ax), z1 = y * Math.sin(ax) + z * Math.cos(ax);
    const x2 = x * Math.cos(ay) + z1 * Math.sin(ay), z2 = -x * Math.sin(ay) + z1 * Math.cos(ay);
    return [x2, y1, z2];
  };
  const P = atoms.map((a) => ({ el: a.el, q: rot(a.p.map((v, k) => v - cen[k])), r: 0.34 * (VDW[a.el] || 2.0) }));
  // Bonds.
  const bonds = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = atoms[i], b = atoms[j];
    if (a.el === "H" && b.el === "H") continue;
    const d2 = (a.p[0] - b.p[0]) ** 2 + (a.p[1] - b.p[1]) ** 2 + (a.p[2] - b.p[2]) ** 2;
    const max = (COV[a.el] || 1.6) + (COV[b.el] || 1.6) + 0.25;
    if (d2 > 0.5 && d2 < max * max) bonds.push([i, j]);
  }
  // Fit: the drawing's extent (atoms with their radii) fills ~90% of the box.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const a of P) { x0 = Math.min(x0, a.q[0] - a.r); x1 = Math.max(x1, a.q[0] + a.r); y0 = Math.min(y0, a.q[1] - a.r); y1 = Math.max(y1, a.q[1] + a.r); }
  const s = 0.9 * Math.min(W / Math.max(x1 - x0, 1e-6), H / Math.max(y1 - y0, 1e-6));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const X = (q) => r2(W / 2 + (q[0] - cx) * s), Y = (q) => r2(H / 2 - (q[1] - cy) * s);
  const items = [];
  const stick = 0.12 * s * 2;
  for (const [i, j] of bonds) {
    const a = P[i], b = P[j];
    const m = [0, 1, 2].map((k) => (a.q[k] + b.q[k]) / 2);
    for (const [u, w] of [[a, m], [b, m]]) {
      items.push({ z: (u.q[2] + w[2]) / 2 - 0.01, svg: `<line x1="${X(u.q)}" y1="${Y(u.q)}" x2="${X(w)}" y2="${Y(w)}" stroke="${hex(mix(colorOf(u.el), 0, 0.18))}" stroke-width="${r2(stick)}"/>` });
    }
  }
  const els = [...new Set(P.map((a) => a.el))];
  const gid = (el) => "g" + (el || "X");
  for (const a of P) items.push({ z: a.q[2], svg: `<circle cx="${X(a.q)}" cy="${Y(a.q)}" r="${r2(a.r * s)}" fill="url(#${gid(a.el)})"/>` });
  items.sort((p, q) => p.z - q.z);
  const defs = els.map((el) => {
    const c = colorOf(el);
    return `<radialGradient id="${gid(el)}" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="${hex(mix(c, 255, 0.6))}"/><stop offset="0.45" stop-color="${hex(c)}"/><stop offset="1" stop-color="${hex(mix(c, 0, 0.45))}"/></radialGradient>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs><g stroke-linecap="butt">${items.map((i) => i.svg).join("")}</g></svg>`;
}
