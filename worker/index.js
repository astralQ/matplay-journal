// Worker in front of the static site (dist/). Static files are served by the assets binding as
// before; only /api/* reaches this code (run_worker_first in wrangler.jsonc).
//
// POST /api/track: first-party page-view beacon, the same design as the astralQ marketing site's
// tracker (astralQ/frontend app/api/track). Views go to the shared web-analytics D1 store
// (page_views), tagged with this site's host so the analytics dashboard can report the journal
// on its own. Anonymous: a rotating session id from the browser, Cloudflare's country / region /
// city, the path, the referrer and the device class. No IP, no cookies.

const clip = (v, n) => {
  if (v == null) return null;
  const s = String(v).slice(0, n);
  return s.length ? s : null;
};
const DEVICES = new Set(["desktop", "mobile", "tablet"]);
const noContent = () => new Response(null, { status: 204 });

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
    await db
      .prepare(
        `INSERT OR IGNORE INTO page_views
         (vid, ts, session_id, path, referrer, country, region, city, device, dwell_ms, host)
         VALUES (?,?,?,?,?,?,?,?,?,NULL,?)`,
      )
      .bind(
        clip(body.vid, 40) || crypto.randomUUID(),
        new Date().toISOString(),
        clip(body.sessionId, 64) || "anon",
        clip(String(body.path || "/").split("?")[0], 512) || "/",
        clip(body.referrer, 512),
        clip(cf.country, 8),
        clip(cf.region, 64),
        clip(cf.city, 64),
        DEVICES.has(String(body.device)) ? String(body.device) : null,
        clip(url.host, 128),
      )
      .run();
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
