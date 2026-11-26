/* Interaction layer. Visual references: Originkit Magnetic Hover/Neon Border
   and the DaisyUI 3D hover/theme-swap examples supplied by the site owner.
   One delegated pointer listener and one settling spring loop; no dependencies. */
(function () {
  "use strict";
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const isArabic = () => root.lang.startsWith("ar");
  const theme = document.getElementById("ds-theme-toggle");
  if (theme) {
    theme.querySelector("[data-theme-label]")?.classList.add("ds-sr-only");
    theme.insertAdjacentHTML("beforeend", `
      <svg class="hub-theme-icon hub-theme-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
      <svg class="hub-theme-icon hub-theme-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.8 13A8.8 8.8 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z"/></svg>`);
  }

  /* Neon is applied after translation so text replacement cannot remove it. */
  const neonTargets = [...document.querySelectorAll(".hub-section-title, .hub-hero-preview, .hub-form-card")];
  neonTargets.forEach((el) => el.classList.add("hub-neon"));
  if (typeof IntersectionObserver !== "undefined") {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      entry.target.classList.toggle("is-in-view", entry.isIntersecting);
    }), { rootMargin: "40px" });
    neonTargets.forEach((el) => observer.observe(el));
  }

  const targets = [...document.querySelectorAll(
    "button:not(.hub-mobile-menu-btn), .hub-pill-cta, .hub-text-link, .hub-case-link, .hub-circle-btn, .ds-footer-links a, .hub-device-card, .hub-hero-preview"
  )];
  const items = targets.map((el) => {
    const card = el.matches(".hub-device-card, .hub-hero-preview");
    el.classList.add("hub-magnetic");
    if (card) el.classList.add("hub-tilt");
    else if (!el.matches(".ds-icon-btn, .hub-scope-chip")) el.classList.add("hub-sweep");
    return { el, card, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, rect: null };
  });
  let raf = 0, last = 0, dirty = true;
  let px = -9999, py = -9999;
  const canMove = () => fine.matches && !reduce.matches && !document.hidden;
  function measure() {
    items.forEach((item) => {
      /* Remove the current translation from the cached hit rectangle. */
      const r = item.el.getBoundingClientRect();
      item.rect = { left: r.left - item.x, top: r.top - item.y, width: r.width, height: r.height,
        visible: r.bottom > 0 && r.top < innerHeight && r.width > 0 && r.height > 0 };
    });
    dirty = false;
  }
  function chooseTargets() {
    if (dirty) measure();
    items.forEach((item) => {
      const r = item.rect;
      const allowed = canMove() && r.visible && !item.el.disabled;
      const dx = px - r.left - r.width / 2;
      const dy = py - r.top - r.height / 2;
      const gap = Math.hypot(Math.max(0, Math.abs(dx) - r.width / 2), Math.max(0, Math.abs(dy) - r.height / 2));
      const reach = item.card ? 12 : 40;
      const active = allowed && gap < reach;
      const falloff = active ? Math.max(0, 1 - gap / reach) : 0;
      const limit = item.card ? 4 : item.el.matches(".ds-icon-btn") ? 2 : 9;
      item.tx = Math.max(-limit, Math.min(limit, dx * 0.12 * falloff));
      item.ty = Math.max(-limit, Math.min(limit, dy * 0.12 * falloff));
      if (item.card) {
        const preview = item.el.matches(".hub-hero-preview");
        const rx = active ? Math.max(-4, Math.min(4, -dy / r.height * 9)) : preview ? 5 : 0;
        const ry = active ? Math.max(-5, Math.min(5, dx / r.width * 10)) : preview ? (root.dir === "rtl" ? 10 : -10) : 0;
        item.el.style.setProperty("--tilt-x", `${rx}deg`);
        item.el.style.setProperty("--tilt-y", `${ry}deg`);
      }
    });
  }
  function spring(now) {
    raf = 0;
    const dt = Math.min(last ? (now - last) / 1000 : 1 / 60, 0.032);
    last = now;
    let moving = false;
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    items.forEach((item) => {
      for (let i = 0; i < steps; i++) {
        item.vx += ((item.tx - item.x) * 650 - item.vx * 45) * h;
        item.vy += ((item.ty - item.y) * 650 - item.vy * 45) * h;
        item.x += item.vx * h;
        item.y += item.vy * h;
      }
      const settled = Math.abs(item.tx - item.x) + Math.abs(item.ty - item.y) + Math.abs(item.vx) + Math.abs(item.vy) < 0.025;
      if (settled) { item.x = item.tx; item.y = item.ty; item.vx = 0; item.vy = 0; }
      else moving = true;
      item.el.style.setProperty("--mag-x", `${item.x.toFixed(3)}px`);
      item.el.style.setProperty("--mag-y", `${item.y.toFixed(3)}px`);
    });
    if (moving && canMove()) raf = requestAnimationFrame(spring);
    else last = 0;
  }
  function start() { if (!raf && canMove()) raf = requestAnimationFrame(spring); }
  function reset() {
    px = py = -9999;
    dirty = true;
    chooseTargets();
    if (!canMove()) {
      cancelAnimationFrame(raf); raf = 0; last = 0;
      items.forEach((item) => {
        item.x = item.y = item.vx = item.vy = 0;
        item.el.style.removeProperty("--mag-x");
        item.el.style.removeProperty("--mag-y");
      });
    } else start();
  }
  window.addEventListener("pointermove", (event) => {
    if (!canMove()) return;
    px = event.clientX; py = event.clientY;
    chooseTargets();
    start();
  }, { passive: true });
  document.addEventListener("pointerleave", reset);
  window.addEventListener("blur", reset);
  window.addEventListener("scroll", () => { dirty = true; reset(); }, { passive: true });
  window.addEventListener("resize", reset, { passive: true });
  reduce.addEventListener("change", reset);
  fine.addEventListener("change", reset);
  document.addEventListener("visibilitychange", () => {
    root.classList.toggle("hub-tab-hidden", document.hidden);
    reset();
  });
  document.addEventListener("pointerover", (event) => {
    const button = event.target.closest(".hub-sweep");
    if (!button || !fine.matches || reduce.matches) return;
    const r = button.getBoundingClientRect();
    const x = event.clientX - r.left;
    button.style.setProperty("--sweep-x", `${root.dir === "rtl" ? r.width - x : x}px`);
    button.style.setProperty("--sweep-y", `${event.clientY - r.top}px`);
    button.style.setProperty("--sweep-size", `${Math.ceil(2 * Math.hypot(r.width, r.height))}px`);
  }, { passive: true });
  document.addEventListener("focusin", (event) => {
    if (!event.target.matches(".hub-sweep")) return;
    const r = event.target.getBoundingClientRect();
    event.target.style.setProperty("--sweep-x", "50%");
    event.target.style.setProperty("--sweep-y", "50%");
    event.target.style.setProperty("--sweep-size", `${Math.ceil(2 * Math.hypot(r.width, r.height))}px`);
  });
  /* Keep labels and geometry aligned after the existing language engine runs. */
  function syncLabels() {
    const nav = document.getElementById("ds-mini-graph");
    if (nav) nav.setAttribute("aria-label", isArabic() ? "التنقل بين المواقع" : "Navigate the four sites");
    const menu = document.getElementById("hub-mobile-drawer");
    if (menu) menu.setAttribute("aria-label", isArabic() ? "أقسام الصفحة" : "Page sections");
    const preview = document.querySelector(".hub-hero-preview");
    if (preview) preview.setAttribute("aria-label", isArabic() ? "استكشف برنامج AutoDeploy" : "Explore AutoDeploy");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue("--bg-paper").trim();
    dirty = true;
    reset();
  }
  new MutationObserver(syncLabels).observe(root, { attributes: true, attributeFilter: ["lang", "dir", "data-theme"] });
  const curtainLabel = document.getElementById("ds-curtain-label");
  if (curtainLabel) {
    new MutationObserver(() => {
      const value = isArabic() ? "الخدمات" : "Services Hub";
      if (curtainLabel.textContent !== value) curtainLabel.textContent = value;
    }).observe(curtainLabel, { childList: true });
  }
  syncLabels();
})();
