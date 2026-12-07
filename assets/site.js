// MatPlay Journal pages: theme toggle, cover cards that turn over to their summary, search and
// filters on the paper list, the reader's contents highlight and the Cite panel's copy buttons.
(() => {
  const root = document.documentElement;
  const KEY = "mpj-theme";

  document.querySelectorAll("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    const light = !root.classList.contains("light");
    root.classList.toggle("light", light);
    try { localStorage.setItem(KEY, light ? "light" : "dark"); } catch { /* this visit only */ }
  }));

  // A card turns over once a mouse pointer rests on it, one card at a time; touch opens the paper.
  let timer = 0;
  document.querySelectorAll(".teo-cov.flips").forEach((c) => {
    c.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(timer);
      timer = setTimeout(() => c.classList.add("on"), 300);
    });
    c.addEventListener("pointerleave", () => { clearTimeout(timer); c.classList.remove("on"); });
  });

  // Search and filters (the list is in the page; nothing is fetched).
  const grid = document.getElementById("papers");
  if (grid) {
    const cards = [...grid.querySelectorAll(".teo-cov")];
    const q = document.getElementById("q");
    const sels = [...document.querySelectorAll("select[data-filter]")];
    const count = document.getElementById("count");
    const empty = document.getElementById("empty");
    const clear = document.getElementById("clear");
    const params = new URLSearchParams(location.search);
    if (q && params.get("q")) q.value = params.get("q");
    for (const s of sels) {
      const v = params.get(s.dataset.filter);
      if (v && [...s.options].some((o) => o.value === v)) s.value = v;
    }
    const apply = (push) => {
      const words = (q?.value || "").toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      for (const c of cards) {
        const hay = c.dataset.hay || "";
        const ok = words.every((w) => hay.includes(w)) && sels.every((s) => !s.value || (c.dataset[s.dataset.filter] || "").split("|").includes(s.value));
        c.hidden = !ok;
        if (ok) n++;
      }
      if (count) count.textContent = n === cards.length ? `${n} papers` : `${n} of ${cards.length} papers`;
      if (empty) empty.hidden = n > 0;
      if (clear) clear.hidden = !(words.length || sels.some((s) => s.value));
      if (push) {
        const p = new URLSearchParams();
        if (q?.value.trim()) p.set("q", q.value.trim());
        for (const s of sels) if (s.value) p.set(s.dataset.filter, s.value);
        const qs = p.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
      }
    };
    q?.addEventListener("input", () => apply(true));
    sels.forEach((s) => s.addEventListener("change", () => apply(true)));
    clear?.addEventListener("click", () => { if (q) q.value = ""; sels.forEach((s) => { s.value = ""; }); apply(true); });
    apply(false);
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
      b.textContent = "Copied";
      setTimeout(() => { b.textContent = t; }, 1600);
    }).catch(() => {});
  }));
})();
