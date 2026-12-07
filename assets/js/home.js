/* Matias Indacochea · homepage interactions (v5)
 *
 * Every feature runs inside feature("name", ...). If one throws (a renamed class, a removed element), it's logged and
 * skipped and everything else keeps working. Features return early when their part of the page isn't there.
 * mi (the chat in the corner and its tour) is assets/js/mi.js, loaded just before this file; it reports in
 * html[data-mi]. After start-up html[data-portfolio] is "ok", or "errors" with data-portfolio-errors="names" (this
 * file's features and mi's together). tools/check.py reads that in real Chrome.
 *
 * Reduced motion: the inline <head> script leaves html.js off, so nothing fades, turns or scrolls smoothly.
 */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const q = location.search;
  const capture = /[?&]capture\b/.test(q);

  const failed = [];
  function feature(name, fn) {
    try { fn(); } catch (err) {
      failed.push(name);
      console.error(`[portfolio] "${name}" failed and was skipped:`, err);
    }
  }

  // ?capture renders final states for screenshots; &from=<px> shifts the page up for part screenshots
  feature("capture", () => {
    if (!capture) return;
    const fm = q.match(/from=(\d+)/);
    if (fm) document.body.style.marginTop = `-${fm[1]}px`;
    addEventListener("load", () => root.setAttribute("data-capture-height", root.scrollHeight));
  });

  // the phone menu (under 861px): Menu opens the five links inside the nav pill; ?menu opens it for screenshots
  feature("menu", () => {
    const nav = $(".nav"), mb = nav && $(".menu", nav);
    if (!mb) return;
    mb.addEventListener("click", () => { const o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", o); });
    $$(".sheet a", nav).forEach(a => a.addEventListener("click", () => { nav.classList.remove("open"); mb.setAttribute("aria-expanded", "false"); }));
    if (/menu/.test(q)) { nav.classList.add("open"); mb.setAttribute("aria-expanded", "true"); }
  });

  /* Try it: the live prototype replaces the still screen, in place. AI Native iOS loads its case-study page at desktop
     size and shows only its live phone (data-crop); if that page can't be read (file://), it opens in a tab. Arriba's
     prototype runs at the Pixel's own 412x925 dp, scaled into the screen hole, with its own status bar brought back
     inside the frame (data-embed="android-app"; the hooks are listed under "embeds" in assets/data/projects.json). */
  feature("try-it", () => {
    $$(".tap[data-src]").forEach(btn => btn.addEventListener("click", () => {
      const dev = btn.parentNode.querySelector(".android,.aiphone"), img = dev && dev.querySelector("img");
      if (!img) return;
      const f = document.createElement("iframe");
      f.title = btn.getAttribute("data-title");
      f.src = btn.getAttribute("data-src");
      const crop = btn.getAttribute("data-crop");
      const fail = () => { f.remove(); window.open(btn.getAttribute("data-src"), "_blank", "noopener"); };
      if (crop) {
        f.addEventListener("load", () => setTimeout(() => {
          try {
            const d = f.contentDocument, st = d.createElement("style");
            st.textContent = "html,body{overflow:hidden!important}";
            d.head.appendChild(st);
            const el = d.querySelector(crop);
            if (!el) return fail();
            const r = el.getBoundingClientRect();
            // the live screen fills the frame's screen (the still's box) and is clipped to its rounded corners
            const X = img.offsetLeft, Y = img.offsetTop, W = img.offsetWidth, H = img.offsetHeight, k = Math.max(W / r.width, H / r.height),
              tx = X + W / 2 - k * (r.left + r.width / 2), ty = Y + H / 2 - k * (r.top + r.height / 2), lx = (X - tx) / k, ly = (Y - ty) / k, lw = W / k, lh = H / k;
            f.style.transform = `translate(${tx}px,${ty}px) scale(${k})`;
            f.style.clipPath = `inset(${ly}px ${f.offsetWidth - lx - lw}px ${f.offsetHeight - ly - lh}px ${lx}px round ${W * 0.139 / k}px)`;
            f.style.visibility = "visible";
            img.style.visibility = "hidden";
          } catch (e) { fail(); }
        }, 700));
      } else {
        f.addEventListener("load", () => {
          img.style.visibility = "hidden";
          if (btn.getAttribute("data-embed") === "android-app") {
            try {
              const d = f.contentDocument, st = d.createElement("style");
              st.textContent = "body.frameless header.top{display:none!important}body.frameless #devWrap{height:100vh!important}body.frameless .sbar{display:flex!important}body.frameless .gest{display:block!important}body.frameless .tb{padding-top:40px!important}body.frameless .vid>div[style*=\"top:44px\"]{top:44px!important}body.frameless .lock .clk{margin-top:84px!important}";
              d.head.appendChild(st);
            } catch (e) { /* cross-origin: the prototype keeps its own look */ }
          }
        });
      }
      if (dev.classList.contains("android")) {
        const fitK = () => dev.style.setProperty("--k", (dev.clientWidth * 0.896266 / 412).toFixed(5));
        fitK();
        if ("ResizeObserver" in window) new ResizeObserver(fitK).observe(dev); else addEventListener("resize", fitK);
      }
      dev.appendChild(f);
      btn.hidden = true;
    }));
  });

  // which product is on screen: the slim progress marks under the nav, and the nav's section state. The floating mi
  // button waits until the splash has scrolled away: <body class="at-top"> ships in index.html (so mi never shows on
  // the splash before the scripts run, read by mi.css), this observer takes it from there, and wherever it can't run
  // mi is let out, so it's never stuck hidden.
  feature("progress", () => {
    const sp = document.getElementById("top");
    if (!("IntersectionObserver" in window) || !sp) { document.body.classList.remove("at-top"); return; }
    // its top margin stays above #work's scroll-margin-top (84px on phones), so landing on #work lets mi out
    new IntersectionObserver(es => document.body.classList.toggle("at-top", es[es.length - 1].isIntersecting), { rootMargin: "-90px 0px -60% 0px" }).observe(sp);
    const nav = $(".nav"), prog = $(".prog");
    if (!nav || !prog) return;
    const pn = $(".pn", prog), marks = {}, navl = {}, act = {};
    $$("a", prog).forEach(a => { marks[a.getAttribute("href").slice(1)] = a; });
    $$("a.l", nav).forEach(a => { navl[a.getAttribute("href").slice(1)] = a; });
    // Work stays lit on the statement and index screen and on every product screen
    const po = new IntersectionObserver(es => {
      es.forEach(e => {
        const id = e.target.id, m = marks[id];
        act[id] = e.isIntersecting;
        if (m) {
          if (e.isIntersecting) {
            Object.keys(marks).forEach(k => marks[k].removeAttribute("aria-current"));
            m.setAttribute("aria-current", "true");
            if (pn) pn.textContent = m.getAttribute("aria-label").slice(3);
            prog.classList.add("vis");
          } else if (m.hasAttribute("aria-current")) { m.removeAttribute("aria-current"); prog.classList.remove("vis"); }
        } else if (navl[id] && id !== "work") navl[id].classList.toggle("on", e.isIntersecting);
      });
      if (navl.work) navl.work.classList.toggle("on", !!act.work || Object.keys(marks).some(k => act[k]));
    }, { rootMargin: "-49% 0px -50% 0px" });
    Object.keys(marks).concat(["work", "how", "system", "about", "contact"]).forEach(k => { const t = document.getElementById(k); if (t) po.observe(t); });
  });
  if (failed.includes("progress")) document.body.classList.remove("at-top"); // it threw: mi must not stay hidden

  // the shelf swipes sideways under 1069px: a card reached with Tab comes fully into view (the browser's own focus
  // scroll can leave it mostly off-screen). Only the shelf moves, sideways; its snap points settle the card.
  feature("shelf-focus", () => {
    const shelf = $(".shelf");
    if (!shelf) return;
    shelf.addEventListener("focusin", e => {
      const li = e.target.closest("li");
      if (!li || shelf.scrollWidth <= shelf.clientWidth) return;
      const r = li.getBoundingClientRect(), s = shelf.getBoundingClientRect(), pad = parseFloat(getComputedStyle(shelf).scrollPaddingLeft) || 0;
      if (r.left < s.left + pad) shelf.scrollBy({ left: r.left - s.left - pad });
      else if (r.right > s.right - pad) shelf.scrollBy({ left: r.right - s.right + pad });
    });
  });

  // fade-up on scroll (html.js only, so never with reduced motion or in ?capture). html.rv-live tells the CSS the
  // observer runs; without it, the head script's is-ready shows everything after 3s.
  feature("reveal", () => {
    if (!root.classList.contains("js")) return;
    const els = $$(".rv");
    if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -2% 0px" }); // a small margin: a line resting at the bottom of a snapped screen still shows
    els.forEach(e => io.observe(e));
    root.classList.add("rv-live");
  });

  // for tools/check.py: did every feature start, here and in mi.js?
  if (root.dataset.mi !== "ok") failed.push(root.dataset.mi === "errors" ? `mi:${root.dataset.miErrors || "?"}` : "mi (mi.js didn't run)");
  root.dataset.portfolio = failed.length ? "errors" : "ok";
  if (failed.length) root.dataset.portfolioErrors = failed.join(",");
})();
