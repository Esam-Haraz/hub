/* Services Hub: navigation, section index and existing contact workflow.
   Visual effects are isolated in hub-effects.js and hub-bg.js. */
(function () {
  "use strict";
  const cfg = window.SITE_CONFIG || {};
  const root = document.documentElement;
  const ar = () => root.lang.startsWith("ar");
  function navigation() {
    const header = document.getElementById("hub-header");
    const hero = document.getElementById("hub-hero");
    const rail = document.getElementById("hub-index-rail");
    const button = document.getElementById("hub-mobile-menu-btn");
    const drawer = document.getElementById("hub-mobile-drawer");
    const links = [...document.querySelectorAll("[data-index-target]")];
    const sections = ["work", "services", "about", "contact"].map((id) => document.getElementById(id)).filter(Boolean);
    let queued = false, lastActive;
    function update() {
      queued = false;
      header?.classList.toggle("is-scrolled", scrollY > 24);
      rail?.classList.toggle("is-visible", !hero || hero.getBoundingClientRect().bottom <= innerHeight * 0.25);
      let active = sections[0]?.id;
      sections.forEach((section) => {
        if (section.getBoundingClientRect().top < innerHeight * 0.4) active = section.id;
      });
      if (active === lastActive) return;
      lastActive = active;
      links.forEach((link) => {
        if (link.dataset.indexTarget === active) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    }
    function schedule() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    update();
    if (!button || !drawer) return;
    /* This is a non-modal disclosure: Tab can leave it, which closes it. */
    drawer.setAttribute("role", "region");
    function setOpen(open, focusFirst) {
      drawer.classList.toggle("is-open", open);
      button.setAttribute("aria-expanded", String(open));
      if (open && focusFirst) drawer.querySelector("a")?.focus();
    }
    button.addEventListener("click", () => setOpen(button.getAttribute("aria-expanded") !== "true", false));
    drawer.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false, false)));
    document.addEventListener("click", (event) => {
      if (!drawer.contains(event.target) && !button.contains(event.target)) setOpen(false, false);
    });
    document.addEventListener("focusin", (event) => {
      if (!drawer.contains(event.target) && !button.contains(event.target)) setOpen(false, false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && drawer.classList.contains("is-open")) {
        setOpen(false, false);
        button.focus();
      } else if (event.key === "ArrowDown" && document.activeElement === button) {
        event.preventDefault();
        setOpen(true, true);
      }
    });
    matchMedia("(min-width: 1100px)").addEventListener("change", () => setOpen(false, false));
  }
  function hydrateConfig() {
    const available = document.getElementById("hub-availability-pill");
    if (available) available.hidden = cfg.AVAILABLE !== true;
    const email = document.getElementById("hub-channel-email");
    if (email) {
      email.href = `mailto:${cfg.EMAIL || cfg.email}`;
      email.querySelector("[data-channel-value]").textContent = cfg.EMAIL || cfg.email;
    }
    const linkedin = document.getElementById("hub-channel-linkedin");
    const github = document.getElementById("hub-channel-github");
    if (linkedin) linkedin.href = cfg.LINKEDIN || cfg.linkedinUrl;
    if (github) github.href = cfg.GITHUB || "https://github.com/Esam-Haraz";
    const wa = String(cfg.WHATSAPP || "").replace(/\D/g, "");
    const channels = document.getElementById("hub-channels-list");
    if (wa.length >= 8 && channels) {
      const link = document.createElement("a");
      link.id = "hub-channel-whatsapp";
      link.className = "hub-channel-row";
      link.href = `https://wa.me/${wa}`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.innerHTML = '<span class="hub-channel-text" data-i18n="chWhatsapp">WhatsApp</span><span aria-hidden="true">↗</span>';
      channels.appendChild(link);
    }
  }
  function contact() {
    const form = document.getElementById("hub-contact-form");
    if (!form) return;
    const chips = [...form.querySelectorAll("[data-scope]")];
    const submit = form.querySelector('[type="submit"]');
    const status = document.getElementById("hub-form-status");
    const statusText = document.getElementById("hub-form-status-text");
    let pending = false;
    function message(en, arabic, state = "success") {
      statusText.textContent = ar() ? arabic : en;
      status.dataset.state = state;
      status.classList.add("is-visible");
    }
    function busy(value) {
      pending = value;
      submit.disabled = value;
      form.setAttribute("aria-busy", String(value));
    }
    chips.forEach((chip) => chip.addEventListener("click", () => {
      chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
    }));
    document.querySelectorAll("[data-select-scope]").forEach((link) => link.addEventListener("click", () => {
      chips.find((chip) => chip.dataset.scope === link.dataset.selectScope)?.setAttribute("aria-pressed", "true");
    }));
    function compose() {
      const name = document.getElementById("hub-field-name").value.trim();
      const email = document.getElementById("hub-field-email").value.trim();
      const description = document.getElementById("hub-field-desc").value.trim();
      const scopes = chips.filter((chip) => chip.getAttribute("aria-pressed") === "true").map((chip) => chip.querySelector("[data-chip-label]").textContent.trim());
      const scope = scopes.join(" + ") || (ar() ? "استفسار عام" : "General inquiry");
      const subject = ar() ? `طلب مشروع جديد (${scope}) - ${name || "زائر الموقع"}` : `New Project Inquiry (${scope}) - ${name || "Website Visitor"}`;
      const body = ar()
        ? `الاسم: ${name || "-"}\nالبريد الإلكتروني: ${email || "-"}\nنوع المشروع: ${scope}\n\nتفاصيل المشروع:\n${description || "-"}`
        : `Name: ${name || "-"}\nEmail: ${email || "-"}\nProject Type: ${scope}\n\nProject Description:\n${description || "-"}`;
      return { name, email, description, scopes, subject, body };
    }
    document.getElementById("hub-copy-msg-btn")?.addEventListener("click", async () => {
      const data = compose();
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(`${data.subject}\n\n${data.body}`);
        message("Message text copied to clipboard.", "تم نسخ نص الرسالة إلى الحافظة.");
      } catch (_) {
        message("Clipboard unavailable. Select your text or use the email link.", "تعذر النسخ. حدد النص لنسخه أو استخدم رابط البريد الإلكتروني.", "error");
      }
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (pending || form.querySelector('[name="website_url"]').value.trim()) return;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const data = compose();
      /* Reject whitespace-only values without changing the submitted data shape. */
      if (!data.name || !data.description) {
        message("Enter your name and a project description.", "اكتب اسمك ووصف المشروع.", "error");
        (!data.name ? document.getElementById("hub-field-name") : document.getElementById("hub-field-desc")).focus();
        return;
      }
      const endpoint = String(cfg.FORM_ENDPOINT || "").trim();
      if (endpoint) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        busy(true);
        message("Sending your message…", "جارٍ إرسال رسالتك…", "loading");
        try {
          const response = await fetch(endpoint, {
            method: "POST", signal: controller.signal,
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ name: data.name, email: data.email, scopes: data.scopes, message: data.description })
          });
          if (!response.ok) throw new Error("Submission failed");
          form.reset();
          chips.forEach((chip) => chip.setAttribute("aria-pressed", "false"));
          message("Your message has been sent.", "تم إرسال رسالتك بنجاح.");
          return;
        } catch (_) {
          message("The online form could not confirm delivery. Your email app will open with a copy.", "تعذر تأكيد إرسال النموذج. سيفتح تطبيق البريد بنسخة من الرسالة.", "error");
        } finally {
          clearTimeout(timer);
          busy(false);
        }
      }
      const recipient = cfg.EMAIL || cfg.email;
      const url = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(data.body)}`;
      if (!endpoint) message("Opening your email app with the prepared message.", "جارٍ فتح تطبيق البريد بالرسالة المجهزة.");
      window.location.href = url;
    });
  }
  navigation();
  hydrateConfig();
  contact();
})();
