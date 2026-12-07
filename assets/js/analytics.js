/* Google Analytics 4 for the portfolio and its case studies. The ID lives only here.
   Loaded by index.html, brand/, 404.html, and (through return.js) every case study.

   Accuracy:
     - skips iframes, so the homepage's live prototypes (Try it) don't count as visits
     - skips local previews (localhost, 127.0.0.1, files), including tools/check.py's browser test
     - skips your own devices: open https://matiasindacochea.com/?no-analytics once per browser
       (?analytics turns it back on). ?ga-debug sends events to Admin > DebugView instead of reports.

   Events (see CLAUDE.md for the GA setup that goes with them):
     resume_download     link_location            key event
     contact_click       method, link_location    key event (email, phone, linkedin)
     case_study_open     project, link_location   opened a case study (View case study, a link in mi's answers)
     project_jump        project, link_location   jumped to a product on the homepage (ring, shelf card, progress marks;
                                                  a link to a screen inside a product, like #ob-change, counts as that product)
     app_store_click     project, link_location   an App Store link (Offerboard's badge)
     prototype_tap       project, link_location   opened a working prototype: Try it (Arriba Perú, AI Native iOS), Halo's Live demo
     film_play           project, link_location   Halo's 36-second explainer
     section_view        section                  scrolled to a homepage section or product (work:<id>), once each
     portfolio_bar_click action, project          the bar at the bottom of a case study
     ai_chat_open                                 opened mi, the chat (mi.js sends "mi:open")
     ai_chat_ask         method                   asked mi something: suggestion | typed ("mi:ask"; never the text)
     site_tour           action, method, section  mi's tour: start | complete | exit; bubble | suggestion | typed; the stop's data-id */
(() => {
  const ID = "G-CXQW1Q5LL0";

  if (window.self !== window.top) return;
  if (location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost|.*\.test)$/.test(location.hostname)) return;
  const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
  const q = new URLSearchParams(location.search);
  if (q.has("no-analytics")) store("mi-no-analytics", "1");
  if (q.has("analytics")) store("mi-no-analytics", null);
  if (q.has("ga-debug")) store("mi-ga-debug", "1");
  if (store("mi-no-analytics")) return;
  if (window.__miAnalytics) return; // loaded twice
  window.__miAnalytics = true;

  const caseStudy = (location.pathname.match(/\/work\/([^/]+)\//) || [])[1];
  const group = caseStudy ? "Case study" : /\/brand\//.test(location.pathname) ? "Identity"
    : document.querySelector('meta[name="robots"][content*="noindex"]') ? "Not found" : "Home";

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  gtag("js", new Date());
  gtag("config", ID, Object.assign({ content_group: group }, store("mi-ga-debug") ? { debug_mode: true } : {}));
  const tag = document.createElement("script");
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.appendChild(tag);

  const send = (name, params) => gtag("event", name, params);

  /* ---- which project and where on the page. A product on the homepage is an <article class="proj" id="…"> whose
     "View case study" link names its folder in work/. */
  const PANEL = "article.proj[id], article.project[id]";
  const slugFrom = v => ((/(?:^|\/)work\/([^/?#]+)/.exec(v || "") || [])[1]);
  const slugFromAnchor = id => { // a product, or a screen inside one (the ring's Job Search HQ tile goes to #ob-change)
    const el = id && document.getElementById(id), panel = el && el.closest(PANEL);
    const link = panel && panel.querySelector("[data-href], a[href*='work/']");
    return link ? slugFrom(link.getAttribute("data-href") || link.getAttribute("href")) : undefined;
  };
  const projectOf = el => {
    for (let n = el; n && n.getAttribute; n = n.parentElement) {
      for (const k of ["data-path", "data-src", "data-href", "href"]) {
        const v = n.getAttribute(k);
        const s = slugFrom(v) || (k === "href" && v && v[0] === "#" ? slugFromAnchor(v.slice(1)) : undefined);
        if (s) return s;
      }
      if (n.matches && n.matches(PANEL)) return slugFromAnchor(n.id) || caseStudy;
    }
    return caseStudy;
  };
  const areaOf = el => {
    if (el.closest(".nav-pill") || (!caseStudy && el.closest("nav.nav"))) return "nav";
    if (!caseStudy && el.closest("nav.prog")) return "progress";
    if (el.closest(".footer") || (!caseStudy && el.closest("footer.foot"))) return "footer";
    const panel = el.closest(PANEL);
    if (panel) return `work:${panel.id}`;
    const section = el.closest(caseStudy ? "section[id]" : "section[id], header[id]");
    return section ? section.id : caseStudy ? "case_study" : "page";
  };

  /* ---- clicks (one delegated listener; composedPath reaches into the case-study bar's shadow DOM) */
  document.addEventListener("click", e => {
    const path = e.composedPath ? e.composedPath() : [e.target];
    const target = path.find(n => n instanceof Element) || e.target;

    const bar = path.find(n => n instanceof Element && n.hasAttribute && n.hasAttribute("data-portfolio-bar"));
    if (bar) {
      const hit = target.closest("a, button");
      if (!hit) return;
      const label = hit.getAttribute("aria-label") || "";
      const action = hit.classList.contains("home") || hit.classList.contains("all") ? "back_to_portfolio"
        : hit.classList.contains("switch") ? "open_menu"
        : /^Previous/.test(label) ? "previous_project" : /^Next/.test(label) ? "next_project" : "menu_project";
      send("portfolio_bar_click", { action, project: caseStudy, destination: slugFrom(hit.getAttribute("href")) });
      return;
    }

    const el = target.closest("a, button");
    if (!el) return;
    const href = el.getAttribute("href") || "";
    const where = areaOf(el);

    // mi (the chat in the corner) reports its own opens and questions ("mi:open", "mi:ask" below); its links fall through
    if (el.closest("[data-muse]") && (!href || href[0] === "#")) return;

    if (/Resume\.pdf/i.test(href)) return send("resume_download", { link_location: where });
    if (href.startsWith("mailto:")) return send("contact_click", { method: "email", link_location: where });
    if (href.startsWith("tel:")) return send("contact_click", { method: "phone", link_location: where });
    if (/linkedin\.com/i.test(href)) return send("contact_click", { method: "linkedin", link_location: where });
    if (/^https:\/\/apps\.apple\.com\//i.test(href)) return send("app_store_click", { project: projectOf(el), link_location: where });
    if (el.hasAttribute("data-film")) return send("film_play", { project: projectOf(el), link_location: where });
    if (el.hasAttribute("data-prototype") || (el.classList.contains("tap") && el.hasAttribute("data-src"))) {
      return send("prototype_tap", { project: projectOf(el), link_location: where });
    }
    if (!caseStudy && slugFrom(href)) return send("case_study_open", { project: slugFrom(href), link_location: where });
    if (href[0] === "#" && slugFromAnchor(href.slice(1))) return send("project_jump", { project: slugFromAnchor(href.slice(1)), link_location: where });
  }, true);

  /* ---- homepage: how far people scroll */
  const onReady = fn => document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn) : fn();
  onReady(() => {
    if (caseStudy || !("IntersectionObserver" in window)) return;
    const seen = new Set();
    // a section counts once its top reaches the middle of the screen (works for sections taller than the screen)
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      const id = entry.target.id;
      if (!entry.isIntersecting || seen.has(id)) return;
      seen.add(id);
      io.unobserve(entry.target);
      send("section_view", { section: entry.target.matches(PANEL) ? `work:${id}` : id });
    }), { rootMargin: "0px 0px -50% 0px" });
    document.querySelectorAll(`main section[id], ${PANEL}`).forEach(s => io.observe(s));
  });
  // mi: opening the chat and asking (suggestion | typed), never what anyone types
  document.addEventListener("mi:open", () => send("ai_chat_open", {}));
  document.addEventListener("mi:ask", e => send("ai_chat_ask", { method: (e.detail && e.detail.method) || "typed" }));
  // mi's tour: how it started (bubble | suggestion | typed), and whether people finished it or where they left
  document.addEventListener("tour:start", e => send("site_tour", { action: "start", method: e.detail && e.detail.method }));
  document.addEventListener("tour:end", e => {
    const d = e.detail || {};
    send("site_tour", { action: d.completed ? "complete" : "exit", method: d.method, section: d.section });
  });
})();
