// Worker in front of the static site (dist/). Static files are served by the assets binding as
// before; only /api/* reaches this code (run_worker_first in wrangler.jsonc).
//
// POST /api/track: first-party page-view beacon, the same design as the astralQ marketing site's
// tracker (astralQ/frontend app/api/track). Views go to the shared web-analytics D1 store
// (page_views), tagged with this site's host so the analytics dashboard can report the journal
// on its own. Anonymous: a rotating session id from the browser, Cloudflare's country / region /
// city, the path, the referrer and the device class. No cookies. The IP is never stored: it is
// turned into a salted one-way hash (secret IP_SALT) only to count the same address opening the same
// page again within 30 minutes as one view, and the hash is wiped from the row after 24 hours.

const clip = (v, n) => {
  if (v == null) return null;
  const s = String(v).slice(0, n);
  return s.length ? s : null;
};
const DEVICES = new Set(["desktop", "mobile", "tablet"]);
const noContent = () => new Response(null, { status: 204 });
const DEDUPE_MS = 30 * 60 * 1000; // the same address on the same page within this window is one view
const KEEP_HASH_MS = 24 * 60 * 60 * 1000; // a hash is wiped from its row after this long

const ipHash = async (request, env, host) => {
  const ip = request.headers.get("cf-connecting-ip");
  if (!ip || !env.IP_SALT) return null;
  const bytes = new TextEncoder().encode(`${env.IP_SALT}|${host}|${ip}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

export async function track(request, env) {
  const url = new URL(request.url);
  // Same-origin beacons only (the site's own pages).
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== url.host) return new Response("forbidden", { status: 403 });
    } catch {
      return new Response("forbidden", { status: 403 });
    }
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }
  const db = env.ANALYTICS_DB;
  if (!db || !body || typeof body !== "object") return noContent();

  try {
    // Time on page for a view already recorded.
    if (body.type === "dwell" && body.vid) {
      const dwell = Math.max(0, Math.min(3_600_000, Math.round(Number(body.dwellMs) || 0)));
      await db.prepare("UPDATE page_views SET dwell_ms = ? WHERE vid = ?").bind(dwell, clip(body.vid, 40)).run();
      return noContent();
    }
    if (body.type !== "view") return noContent();

    const cf = request.cf || {};
    const host = clip(url.host, 128);
    const path = clip(String(body.path || "/").split("?")[0], 512) || "/";
    const hash = await ipHash(request, env, host);
    const now = Date.now();
    await db
      .prepare(
        `INSERT OR IGNORE INTO page_views
         (vid, ts, session_id, path, referrer, country, region, city, device, dwell_ms, host, ip_hash)
         SELECT ?,?,?,?,?,?,?,?,?,NULL,?,?
         WHERE NOT EXISTS (SELECT 1 FROM page_views WHERE host = ? AND ip_hash = ? AND path = ? AND ts > ?)`,
      )
      .bind(
        clip(body.vid, 40) || crypto.randomUUID(),
        new Date(now).toISOString(),
        clip(body.sessionId, 64) || "anon",
        path,
        clip(body.referrer, 512),
        clip(cf.country, 8),
        clip(cf.region, 64),
        clip(cf.city, 64),
        DEVICES.has(String(body.device)) ? String(body.device) : null,
        host,
        hash,
        host,
        hash,
        path,
        new Date(now - DEDUPE_MS).toISOString(),
      )
      .run();
    // Wipe old hashes now and then (a hash is only needed for the 30-minute window).
    if (hash && Math.random() < 0.05) {
      await db
        .prepare("UPDATE page_views SET ip_hash = NULL WHERE host = ? AND ip_hash IS NOT NULL AND ts < ?")
        .bind(host, new Date(now - KEEP_HASH_MS).toISOString())
        .run();
    }
    return noContent();
  } catch {
    return noContent(); // analytics never fails a visitor
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/track") {
      if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
      return track(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
