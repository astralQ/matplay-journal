// MatPlay Journal pages (dark theme only): cover cards that turn over to their summary, search and
// filters on the paper list, the reader's contents highlight and the Cite panel's copy buttons.
// Page-view beacon, the same design as the astralQ marketing site's tracker: one view per page
// load (a browser refresh is not counted) and the time on page when the page is hidden or left,
// sent to /api/track. Anonymous: a random session id kept in localStorage that rotates after 60
// minutes without a view. No cookies.
// The reader's language. A paper page is written in its own language; the paper list is one page
// for all, so its words and each card's title and summary are switched here to the language the
// reader picked (kept in localStorage), before the dropdowns below are drawn from them.
(() => {
  const UI = __I18N__;
  const CODE = { en: "en", ko: "ko", zh: "zh-Hans", ja: "ja" };
  const fromHtml = { "zh-Hans": "zh" };
  const sel = document.getElementById("lang-sel");
  const onList = !!sel && !sel.dataset.paper;
  let lang = fromHtml[document.documentElement.lang] || document.documentElement.lang || "en";
  if (onList) {
    let p = "";
    try { p = localStorage.getItem("mpj-lang") || ""; } catch { /* default */ }
    lang = CODE[p] ? p : "en";
  }
  window.mpjLang = lang;
  window.mpjT = (k, vars = {}) => {
    const e = UI[k] || {};
    return String(e[lang] || e.en || k).replace(/\{(\w+)\}/g, (_, n) => (n in vars ? String(vars[n]) : `{${n}}`));
  };
  if (!onList || lang === "en") return;
  document.documentElement.lang = CODE[lang];
  const T = window.mpjT;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = T(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = T(el.dataset.i18nPh); });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", T(el.dataset.i18nAria)); });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = T(el.dataset.i18nTitle); });
  // Each piece written in every language: show the reader's (English when it has none).
  const groups = new Set([...document.querySelectorAll("[data-l]")].map((el) => el.parentElement));
  for (const g of groups) {
    const kids = [...g.children].filter((c) => c.dataset.l);
    const pick = kids.find((c) => c.dataset.l === lang) || kids.find((c) => c.dataset.l === "en");
    for (const c of kids) c.hidden = c !== pick;
  }
})();

(() => {
  const SID_KEY = "aq_sid";
  const SID_TTL = 60 * 60 * 1000;
  const uuid = () => { try { return crypto.randomUUID(); } catch { return `${Date.now()}-${Math.random().toString(16).slice(2)}`; } };
  const sessionId = () => {
    try {
      const now = Date.now();
      const [id, ts] = (localStorage.getItem(SID_KEY) || "").split("|");
      const sid = id && now - Number(ts) < SID_TTL ? id : uuid();
      localStorage.setItem(SID_KEY, `${sid}|${now}`);
      return sid;
    } catch { return "anon"; }
  };
  const device = () => {
    const ua = navigator.userAgent || "";
    if (/ipad|tablet/i.test(ua)) return "tablet";
    if (/mobile|android|iphone/i.test(ua)) return "mobile";
    return "desktop";
  };
  const isReload = () => {
    try {
      const nav = performance.getEntriesByType("navigation")[0];
      if (nav && nav.type) return nav.type === "reload";
      return performance.navigation?.type === 1;
    } catch { return false; }
  };
  const send = (payload) => {
    const body = JSON.stringify(payload);
    try { if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) return; } catch { /* fall through */ }
    try { fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {}); } catch { /* ignore */ }
  };
  if (isReload()) return;
  const vid = uuid();
  const start = Date.now();
  send({ type: "view", vid, path: location.pathname, referrer: document.referrer || null, sessionId: sessionId(), device: device() });
  // Time on page: time since the view, sent each time the page is hidden or left (latest wins).
  const flush = () => send({ type: "dwell", vid, dwellMs: Date.now() - start });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  window.addEventListener("pagehide", flush);
})();

(() => {
  // A card turns over once a mouse pointer rests on it, one card at a time; touch opens the paper.
  let timer = 0;
  document.querySelectorAll(".teo-cov.flips").forEach((c) => {
    c.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || c.parentElement.classList.contains("list")) return;
      clearTimeout(timer);
      timer = setTimeout(() => c.classList.add("on"), 300);
    });
    c.addEventListener("pointerleave", () => { clearTimeout(timer); c.classList.remove("on"); });
  });

  // Search and filters (the list is in the page; nothing is fetched).
  const grid = document.getElementById("papers");
  if (grid) {
    let cards = [...grid.querySelectorAll(".teo-cov")];
    const base = cards.slice();
    const sortSel = document.getElementById("sort");
    const q = document.getElementById("q");
    const sels = [...document.querySelectorAll("select[data-filter]")];
    const count = document.getElementById("count");
    const empty = document.getElementById("empty");
    const clear = document.getElementById("clear");
    const params = new URLSearchParams(location.search);
    if (q && params.get("q")) q.value = params.get("q");
    // Each filter takes several values (a paper matching any of them); the chosen ones show as chips.
    const chosen = new Map(sels.map((s) => [s, new Set()]));
    const labelOf = (s, v) => [...s.options].find((o) => o.value === v)?.textContent || v;
    for (const s of sels) {
      for (const v of params.getAll(s.dataset.filter)) if (v && [...s.options].some((o) => o.value === v)) chosen.get(s).add(v);
    }
    const chips = document.getElementById("chips");
    const dds = new Map();
    const closeMulti = () => dds.forEach((d) => { d.wrap.classList.remove("open"); d.btn.setAttribute("aria-expanded", "false"); });
    document.addEventListener("click", (e) => { for (const d of dds.values()) if (!d.wrap.contains(e.target)) { d.wrap.classList.remove("open"); d.btn.setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMulti(); });
    for (const s of sels) {
      const wrap = document.createElement("div");
      wrap.className = "dd multi";
      const btn = document.createElement("button");
      btn.type = "button"; btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-label", s.getAttribute("aria-label") || "");
      const list = document.createElement("ul");
      list.setAttribute("role", "listbox"); list.setAttribute("aria-multiselectable", "true");
      for (const o of [...s.options].slice(1)) {
        const li = document.createElement("li");
        li.setAttribute("role", "option"); li.dataset.v = o.value; li.textContent = o.textContent;
        list.appendChild(li);
      }
      btn.addEventListener("click", () => {
        const was = wrap.classList.contains("open");
        closeMulti();
        if (!was) { wrap.classList.add("open"); btn.setAttribute("aria-expanded", "true"); }
      });
      list.addEventListener("click", (e) => {
        const li = e.target.closest("li");
        if (!li) return;
        const set = chosen.get(s);
        if (set.has(li.dataset.v)) set.delete(li.dataset.v); else set.add(li.dataset.v);
        apply(true);
      });
      s.classList.add("dd-native"); s.tabIndex = -1; s.setAttribute("aria-hidden", "true");
      s.after(wrap);
      wrap.append(btn, list);
      dds.set(s, { wrap, btn, list, all: s.options[0].textContent });
    }
    const paint = (searching) => {
      let any = false;
      if (chips) chips.textContent = "";
      for (const [s, d] of dds) {
        const vals = [...chosen.get(s)];
        d.btn.textContent = !vals.length ? d.all : vals.length === 1 ? labelOf(s, vals[0]) : `${labelOf(s, vals[0])} +${vals.length - 1}`;
        d.wrap.classList.toggle("on", vals.length > 0);
        d.list.querySelectorAll("li").forEach((li) => li.setAttribute("aria-selected", String(chosen.get(s).has(li.dataset.v))));
        for (const v of vals) {
          any = true;
          const c = document.createElement("button");
          c.type = "button"; c.className = "chip"; c.setAttribute("aria-label", `${window.mpjT("remove")} ${labelOf(s, v)}`);
          c.innerHTML = `<span></span><i class="ti ti-x" aria-hidden="true"></i>`;
          c.firstChild.textContent = labelOf(s, v);
          c.addEventListener("click", () => { chosen.get(s).delete(v); apply(true); });
          chips?.appendChild(c);
        }
      }
      if (chips && clear && (any || searching)) chips.appendChild(clear);
      if (chips) chips.hidden = !(any || searching);
      return any;
    };
    if (sortSel && [...sortSel.options].some((o) => o.value === params.get("sort"))) sortSel.value = params.get("sort");
    const order = () => {
      const k = sortSel?.value || "";
      cards = base.slice();
      if (k === "old") cards.reverse();
      else if (k === "title") cards.sort((a, b) => (a.dataset.title || "").localeCompare(b.dataset.title || ""));
      grid.append(...cards);
    };
    order();
    const PAGE = 25; // five rows of five cards
    const pager = document.getElementById("pager");
    let page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
    let view = params.get("view") || "";
    try { if (!view) view = localStorage.getItem("mpj-view") || ""; } catch { /* default */ }
    if (view !== "list") view = "grid";
    const setView = (v, push) => {
      view = v;
      grid.classList.toggle("list", v === "list");
      document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
      try { localStorage.setItem("mpj-view", v); } catch { /* this visit only */ }
      if (push) apply(true, false);
    };
    const apply = (push, reset = true) => {
      if (reset && push) page = 1;
      const words = (q?.value || "").toLowerCase().split(/\s+/).filter(Boolean);
      const hits = cards.filter((c) => {
        const hay = c.dataset.hay || "";
        if (!words.every((w) => hay.includes(w))) return false;
        return sels.every((s) => {
          const set = chosen.get(s);
          return !set.size || (c.dataset[s.dataset.filter] || "").split("|").some((v) => set.has(v));
        });
      });
      const n = hits.length;
      const pages = Math.max(1, Math.ceil(n / PAGE));
      page = Math.min(page, pages);
      const shown = new Set(hits.slice((page - 1) * PAGE, page * PAGE));
      for (const c of cards) c.hidden = !shown.has(c);
      if (count) count.textContent = n === cards.length ? window.mpjT("papersN", { n }) : window.mpjT("papersNofM", { n, m: cards.length });
      if (empty) empty.hidden = n > 0;
      const any = paint(words.length > 0);
      if (clear) clear.hidden = !(words.length || any);
      if (pager) {
        pager.hidden = pages < 2;
        const b = (label, p, o = {}) => `<button type="button" data-page="${p}"${o.on ? ' aria-current="page" class="on"' : ""}${o.off ? " disabled" : ""}${o.aria ? ` aria-label="${o.aria}"` : ""}>${label}</button>`;
        const nums = [];
        for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
        let html = b("&lsaquo;", page - 1, { off: page === 1, aria: window.mpjT("prevPage") });
        let last = 0;
        for (const i of nums) { if (i - last > 1) html += "<span>&hellip;</span>"; html += b(i, i, { on: i === page }); last = i; }
        html += b("&rsaquo;", page + 1, { off: page === pages, aria: window.mpjT("nextPage") });
        pager.innerHTML = html;
      }
      if (push) {
        const p = new URLSearchParams();
        if (q?.value.trim()) p.set("q", q.value.trim());
        for (const s of sels) for (const v of chosen.get(s)) p.append(s.dataset.filter, v);
        if (sortSel?.value) p.set("sort", sortSel.value);
        if (page > 1) p.set("page", String(page));
        if (view === "list") p.set("view", "list");
        const qs = p.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
      }
    };
    pager?.addEventListener("click", (e) => {
      const t = e.target.closest("button[data-page]");
      if (!t || t.disabled) return;
      page = Number(t.dataset.page);
      apply(true, false);
      window.scrollTo(0, 0);
    });
    document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view, true)));
    q?.addEventListener("input", () => apply(true));
    sortSel?.addEventListener("change", () => { order(); apply(true); });
    clear?.addEventListener("click", () => { if (q) q.value = ""; chosen.forEach((set) => set.clear()); closeMulti(); apply(true); });
    setView(view, false);
    apply(false, false);
  }

  // Backspace goes back one page, as on older browsers (not while typing).
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Backspace" || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (history.length > 1) { e.preventDefault(); history.back(); }
  });

  // Back-to-top button, shown once the page has been scrolled.
  const top = document.getElementById("to-top");
  if (top) {
    const show = () => { top.hidden = window.scrollY < 480; };
    window.addEventListener("scroll", show, { passive: true });
    top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    show();
  }

  // Contents: the section in view is marked.
  const toc = [...document.querySelectorAll(".toc a")];
  if (toc.length && "IntersectionObserver" in window) {
    const byId = new Map(toc.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { toc.forEach((a) => a.classList.remove("on")); byId.get(e.target.id)?.classList.add("on"); }
    }, { rootMargin: "0px 0px -70% 0px" });
    document.querySelectorAll(".teo-body section[id]").forEach((s) => io.observe(s));
  }

  // Copy buttons of the Cite panel.
  document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => {
    const el = document.getElementById(b.dataset.copy);
    if (!el || !navigator.clipboard) return;
    navigator.clipboard.writeText(el.textContent).then(() => {
      const t = b.textContent;
      b.textContent = b.dataset.copied || "Copied";
      setTimeout(() => { b.textContent = t; }, 1600);
    }).catch(() => {});
  }));
})();

// Language selector: on a paper it opens that translation; elsewhere it is remembered and the
// cards then open the paper in that language when it has one.
(() => {
  const sel = document.getElementById("lang-sel");
  if (!sel) return;
  const pref = () => { try { return localStorage.getItem("mpj-lang") || ""; } catch { return ""; } };
  const key = sel.dataset.paper;
  if (!key) {
    const p = pref();
    if (p && [...sel.options].some((o) => o.value === p)) sel.value = p;
    const link = () => {
      const l = sel.value;
      document.querySelectorAll("a.teo-cov").forEach((a) => {
        const base = a.getAttribute("href").replace(/^(\/papers\/[^/]+\/).*$/, "$1");
        const has = (a.dataset.langs || "").split(" ").includes(l);
        a.setAttribute("href", l !== "en" && has ? base + l + "/" : base);
      });
    };
    link();
    sel.addEventListener("change", () => { try { localStorage.setItem("mpj-lang", sel.value); } catch { /* this visit only */ } location.reload(); });
    return;
  }
  sel.addEventListener("change", () => {
    try { localStorage.setItem("mpj-lang", sel.value); } catch { /* this visit only */ }
    location.href = "/papers/" + key + "/" + (sel.value === "en" ? "" : sel.value + "/");
  });
})();

// Dropdowns drawn by the page (the browser's own option list is white and bordered): each <select>
// stays as the source of truth and is hidden; a button and a themed list stand in for it.
(() => {
  const open = { cur: null };
  const closeAll = () => { if (open.cur) { open.cur.classList.remove("open"); open.cur.querySelector("button").setAttribute("aria-expanded", "false"); open.cur = null; } };
  document.addEventListener("click", (e) => { if (open.cur && !open.cur.contains(e.target)) closeAll(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
  document.querySelectorAll(".tools select:not([data-filter]), .sortbar select, .lang-sel select").forEach((sel) => {
    const dd = document.createElement("div");
    dd.className = "dd";
    const btn = document.createElement("button");
    btn.type = "button"; btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", sel.getAttribute("aria-label") || "");
    const list = document.createElement("ul");
    list.setAttribute("role", "listbox");
    const sync = () => {
      btn.textContent = sel.options[sel.selectedIndex]?.textContent || "";
      list.querySelectorAll("li").forEach((li) => li.setAttribute("aria-selected", String(li.dataset.v === sel.value)));
    };
    [...sel.options].forEach((o) => {
      const li = document.createElement("li");
      li.setAttribute("role", "option"); li.dataset.v = o.value; li.textContent = o.textContent;
      if (o.lang) li.lang = o.lang;
      if (o.disabled) li.setAttribute("aria-disabled", "true");
      li.addEventListener("click", () => {
        if (o.disabled) return;
        sel.value = o.value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        sync(); closeAll();
      });
      list.appendChild(li);
    });
    btn.addEventListener("click", () => {
      const was = dd.classList.contains("open");
      closeAll();
      if (!was) { dd.classList.add("open"); btn.setAttribute("aria-expanded", "true"); open.cur = dd; }
    });
    sel.addEventListener("change", sync);
    sel.classList.add("dd-native"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
    dd.append(btn, list);
    sel.after(dd);
    sync();
  });
})();

// Figures: click to enlarge; "Cite this figure" copies a ready credit line.
(() => {
  document.addEventListener("click", (e) => {
    const z = e.target.closest("[data-zoom]");
    if (z) {
      const box = document.createElement("div");
      box.className = "lightbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Enlarged figure");
      const im = document.createElement("img"); im.src = z.querySelector("img").src; im.alt = z.querySelector("img").alt;
      box.appendChild(im);
      const onKey = (k) => { if (k.key === "Escape") close(); };
      const close = () => { box.remove(); document.removeEventListener("keydown", onKey); };
      box.addEventListener("click", close); document.addEventListener("keydown", onKey);
      document.body.appendChild(box);
      return;
    }
    const c = e.target.closest("[data-cite-text]");
    if (c) {
      const t = c.dataset.citeText, old = c.innerHTML;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => {}).finally(() => { c.textContent = window.mpjT("copied"); setTimeout(() => { c.innerHTML = old; }, 1600); });
    }
  });
})();

// Structure covers, drawn in the browser with 3Dmol exactly as the app draws its cover stills: one
// hidden viewer (520x380), spheres 0.34 and sticks 0.12 in the app's element colours, the
// three-quarter tilt (20 deg about x, then -30 about y), then a PNG in place of the box.
(() => {
  const boxes = [...document.querySelectorAll("img[data-structure]")];
  if (!boxes.length) return;
  const COL = __ELCOL__;
  let viewerP = null, chain = Promise.resolve();
  const viewer = () => viewerP || (viewerP = new Promise((res) => {
    const sc = document.createElement("script");
    sc.src = "https://cdn.jsdelivr.net/npm/3dmol@2.5.5/build/3Dmol-min.js";
    sc.onload = () => {
      const host = document.createElement("div");
      host.setAttribute("aria-hidden", "true");
      Object.assign(host.style, { position: "fixed", left: "-10000px", top: "0", width: "520px", height: "380px", pointerEvents: "none" });
      document.body.appendChild(host);
      res(window.$3Dmol.createViewer(host, { backgroundColor: "white", backgroundAlpha: 0, antialias: true }));
    };
    sc.onerror = () => res(null);
    document.head.appendChild(sc);
  }));
  const draw = (img) => (chain = chain.then(async () => {
    const v = await viewer();
    if (!v) return;
    const d = await fetch(img.dataset.structure).then((r) => r.json()).catch(() => null);
    if (!d) return;
    v.clear();
    v.addModel(d.cif, "cif");
    const map = Object.fromEntries(d.els.map((e) => [e, COL[e] === undefined ? 0xc8c8c8 : COL[e]]));
    v.setStyle({}, { sphere: { scale: 0.34, colorscheme: { prop: "elem", map } }, stick: { radius: 0.12, colorscheme: { prop: "elem", map } } });
    v.zoomTo(); v.rotate(20, "x"); v.rotate(-30, "y"); v.zoomTo(); v.zoom(__ZOOM__);
    v.render();
    img.src = v.pngURI();
    img.hidden = false;
  }));
  // The image is hidden until drawn, so its box (the cover area) is what comes into view.
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target.querySelector("img[data-structure]")); } }), { rootMargin: "300px" });
  boxes.forEach((b) => io.observe(b.parentElement));
})();
