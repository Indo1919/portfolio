/* mi, Matias's AI, on the homepage (since 2026-12-04, from the approved v5 mock).
 *
 * Two features: "tour" (the guided tour, its spotlight and mi's dot) and "muse" (the character in the corner and its
 * status bubble, and the chat: open, close, Escape, focus return, intro, suggestions, free questions to the worker,
 * guards and error states, the disclaimer). The server (worker/) and its facts (assets/data/persona.txt) are separate.
 * The calm look follows the v5 design system: no liquid glass or tone switching, the bubble runs through its lines once and then
 * rests, and the chat fills the screen on phones. Each feature is isolated: if one throws, it's logged and the other
 * keeps working. html[data-mi] says "ok" or "errors" (data-mi-errors); assets/js/home.js folds it into
 * html[data-portfolio] for tools/check.py. Analytics hears "mi:open", "mi:ask" (method), "tour:start" and "tour:end".
 */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const phone = matchMedia("(max-width: 560px)");
  // ?capture renders final states, for screenshots; ?capture&tour=3 holds stop 3 still (QA only)
  const capture = /[?&]capture\b/.test(location.search);
  if (capture) root.classList.add("mi-capture"); // final states only: no transitions

  const failed = [];
  function feature(name, fn) {
    try { fn(); } catch (err) { failed.push(name); console.error(`[mi] "${name}" failed and was skipped:`, err); }
  }
  const onFrame = [];  // run on scroll (one rAF per frame) and on resize
  const onResize = []; // run on resize
  const ui = {};       // what the tour and the chat share
  // the homepage's menu sheet (phones, home.js "menu"): closed when the tour starts
  ui.closeMenu = () => {
    const nav = $(".nav.open"), mb = nav && $(".menu", nav);
    if (nav) { nav.classList.remove("open"); if (mb) mb.setAttribute("aria-expanded", "false"); }
  };
  const ICON_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  /* ---------------------------------------------------------------- mi's tour
     A short guided tour, only when someone asks: the bubble's "Want a tour of my portfolio?", the chat's "Give me a
     tour", or typing "tour". mi's dot is the guide: it hops out of the mark in the corner, from stop to stop, and back
     onto the i at the end. At each stop the page scrolls to it, the rest dims, and a card explains it once the dot
     lands. The stops are markup ([data-tour-steps] > li); a stop whose target is missing or hidden is skipped. The dim
     is one screen-sized SVG with a hole that lets clicks through, so the stop stays usable. Arrows move, Esc ends. */
  feature("tour", () => {
    const list = $("[data-tour-steps]");
    if (!list) return;
    const steps = $$("li", list).map(li => ({ sels: (li.dataset.target || "").split("||").map(t => t.trim()).filter(Boolean),
      dot: li.dataset.dot || "", id: li.dataset.id || "", end: li.dataset.align === "end", title: li.dataset.title || "", html: li.innerHTML.trim() }));
    const missing = steps.flatMap(s => [...s.sels, s.dot].filter(t => t && !$(t)));
    if (missing.length) { root.dataset.tourMissing = missing.join(" | "); console.warn("[mi] tour stops with no target:", missing.join(", ")); }

    const box = document.createElement("div");
    box.className = "tour";
    box.hidden = true;
    box.innerHTML = `<svg class="tour-dim" aria-hidden="true"><path class="tour-shade" fill-rule="evenodd"/><rect class="tour-ring"/></svg>
      <span class="tour-dot" aria-hidden="true"><i></i></span>
      <section class="tour-card is-away" role="dialog" aria-label="A quick tour by mi" aria-describedby="tour-text">
        <header class="tour-head"><div class="tour-body"><p class="tour-who"><span class="mi-name">mi</span> · Quick tour</p><h2 class="tour-title"></h2></div>
          <button class="muse-x tour-x" type="button" aria-label="End the tour">${ICON_CLOSE}</button></header>
        <p class="tour-text tour-body" id="tour-text" aria-live="polite"></p>
        <footer class="tour-foot"><span class="tour-dots" aria-hidden="true">${steps.map(() => "<i></i>").join("")}</span>
          <button class="tour-back" type="button">Back</button>
          <button class="tour-next" type="button">Next</button></footer>
      </section>`;
    document.body.appendChild(box);
    const shade = $(".tour-shade", box), ring = $(".tour-ring", box), card = $(".tour-card", box), dot = $(".tour-dot", box);
    const titleEl = $(".tour-title", box), textEl = $(".tour-text", box), dots = $$(".tour-dots i", box);
    const back = $(".tour-back", box), next = $(".tour-next", box), quit = $(".tour-x", box);

    const PAD = 10, TOP = 20, M = 16, R = 9; // room around a stop; top edge (the nav steps aside); card margin; the dot's radius
    let on = false, i = -1, cur = null, shown = null, raf = 0, cardW = 0, cardH = 0, method = "", lastFocus = null;
    const seen = el => el && el.getClientRects().length && el.getBoundingClientRect().width ? el : null;
    const usable = j => { // the first target that fits on screen with the card (beside it, or above or below), else the last one there
      const s = steps[j];
      if (!s) return null;
      const els = s.sels.map(t => seen($(t))).filter(Boolean), w = cardW || Math.min(360, innerWidth - 32);
      const fits = el => {
        const r = el.getBoundingClientRect(), side = Math.max(r.left, innerWidth - r.right) - PAD - M * 2 >= w ? (innerWidth - r.right >= r.left ? "right" : "left") : "";
        const beside = side && !covers(el, side); // beside it only where the card leaves the project's title and buttons clear
        return r.height + PAD * 2 <= floorY() - TOP - M - (beside ? 0 : cardH || 200);
      };
      return els.find(fits) || els[els.length - 1] || null;
    };
    // which side of a stop has room for the card, by width alone
    const roomSide = el => {
      const r = el.getBoundingClientRect(), w = cardW || Math.min(360, innerWidth - 32), left = r.left - PAD - M * 2, right = innerWidth - r.right - PAD - M * 2;
      return Math.max(left, right) >= w ? (right >= left ? "right" : "left") : "";
    };
    // A stop whose first target doesn't fit with the standard card (Scowtt's console at 1440x900) still gets that target
    // when it can: under it with a wider, shorter card (the way Halo's film has its card under it); else, on screens taller
    // than the page's short-landscape layout (over 760px), beside it over the project's words but never over its buttons.
    // Short screens (iPhone Duo open, 951x543; its cover, 382x580) keep the stop's fallback target ("A || B").
    const stretch = (j, el) => {
      const s = steps[j], first = s && s.sels.map(t => seen($(t))).filter(Boolean)[0];
      if (!first || first === el || pinned(first)) return null;
      const r = first.getBoundingClientRect(), need = r.height + PAD * 2 + R * 2, ww = Math.min(640, Math.round(r.width + PAD * 2), innerWidth - M * 2);
      if (ww >= cardW + 120) {
        card.style.width = `${ww}px`;
        measure();
        if (need + M + cardH <= floorY() - TOP) return { el: first, mode: "wide", side: "" };
        card.style.width = "";
        measure();
      }
      const side = innerHeight > 760 && need <= floorY() - TOP ? roomSide(first) : "";
      return side && !covers(first, side, true) ? { el: first, mode: "over", side } : null;
    };
    const pinned = el => { for (let n = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === "fixed") return true; return false; };
    // the lowest the card may reach: the screen's bottom margin, or just above mi in the corner when the screen is too
    // narrow for the card to sit beside it (phones), so the card never has to jump up over its stop
    const floorY = () => {
      const orb = $(".muse-launch .muse-orb"), o = orb && orb.getBoundingClientRect();
      return o && o.width && innerWidth - (cardW || Math.min(360, innerWidth - 32)) - M * 2 < o.width + 24 ? Math.min(innerHeight - M, o.top - 12) : innerHeight - M;
    };
    const first = () => steps.findIndex((s, j) => usable(j));
    const last = () => { for (let j = steps.length - 1; j >= 0; j--) if (usable(j)) return j; return -1; };

    // mi's dot: it starts as the dot of the mark in the corner, and sits on top of each stop like it sits on the i
    const home = () => {
      const b = $(".muse-launch .mc-ball circle"), r = b && b.getBoundingClientRect();
      return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, s: Math.max(0.3, r.width / (R * 2)) } : { x: innerWidth - 52, y: innerHeight - 60, s: 0.4 };
    };
    const perch = () => {
      const r = (cur.anchor && seen(cur.anchor) ? cur.anchor : cur.el).getBoundingClientRect(); // its spot, or the stop once that spot is gone (Try it hides itself)
      return { x: r.left + r.width / 2, y: Math.max(TOP + R, r.top - R - 1), s: 1 };
    };
    let dp = null, flight = null, sitting = null, flightTimer = 0;
    const place = () => { if (dp) dot.style.transform = `translate(${(dp.x - R).toFixed(1)}px, ${(dp.y - R).toFixed(1)}px) scale(${dp.s.toFixed(3)})`; };
    const glide = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    function land() {
      if (!flight) return;
      const f = flight;
      flight = null;
      clearTimeout(flightTimer);
      dp = f.to();
      place();
      dot.classList.remove("is-land"); void dot.offsetWidth; dot.classList.add("is-land"); // one squash as it lands
      if (f.after) f.after();
    }
    function fly(to, after) { // a hop in an arc; the landing spot is read live, so it lands right even while the page scrolls
      const from = dp || home(), goal = to(), dist = Math.hypot(goal.x - from.x, goal.y - from.y);
      dot.classList.remove("is-land");
      flight = { from, to, after, t0: performance.now(), dur: Math.min(1100, 560 + dist * 0.4), arc: Math.min(190, 50 + dist * 0.28) };
      if (reduce.matches || capture || dist < 2) { land(); return; }
      clearTimeout(flightTimer);
      flightTimer = setTimeout(land, flight.dur + 150); // lands even when the tab draws no frames
      if (!raf) raf = requestAnimationFrame(loop);
    }
    function moveDot(now) {
      if (flight) {
        const t = Math.min(1, (now - flight.t0) / flight.dur), p = glide(t), g = flight.to(), f = flight.from;
        dp = { x: f.x + (g.x - f.x) * p, y: f.y + (g.y - f.y) * p - flight.arc * 4 * p * (1 - p), s: f.s + (g.s - f.s) * p };
        if (t >= 1) { land(); return; }
      } else if (sitting) dp = sitting(); // it rides along as the page moves
      place();
    }

    // the hole follows its stop every frame (the page moves under it), easing toward it
    const rrect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
      `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
    function draw(snap) {
      if (!on || !cur) return;
      const r = cur.el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
      const x0 = Math.max(6, r.left - PAD), y0 = Math.max(6, r.top - PAD), x1 = Math.min(vw - 6, r.right + PAD), y1 = Math.min(vh - 6, r.bottom + PAD);
      const g = { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
      const k = snap || !shown || reduce.matches || capture ? 1 : 0.25;
      shown = shown && k < 1 ? { x: shown.x + (g.x - shown.x) * k, y: shown.y + (g.y - shown.y) * k, w: shown.w + (g.w - shown.w) * k, h: shown.h + (g.h - shown.h) * k } : g;
      const { x, y, w, h } = shown, rad = Math.max(0, Math.min(cur.rad + PAD, w / 2, h / 2));
      shade.setAttribute("d", `M0 0H${vw}V${vh}H0Z${w && h ? rrect(x, y, w, h, rad) : ""}`);
      ring.setAttribute("x", x); ring.setAttribute("y", y); ring.setAttribute("width", w); ring.setAttribute("height", h);
      ring.setAttribute("rx", rad);
      // the card never covers its stop when there's room: beside it, else below, else above; a stop too big for the
      // screen keeps it docked at the bottom. It also keeps clear of mi in the corner.
      const fl = floorY(), clampX = v => Math.max(M, Math.min(vw - cardW - M, v)), clampY = v => Math.max(TOP, Math.min(fl - cardH, v));
      let cx, cy;
      if (cur.side) {
        cx = cur.side === "right" ? x + w + M : x - M - cardW;
        cy = clampY(y + h / 2 - cardH / 2);
      } else if (fl - (y + h) - M >= cardH) { cx = clampX(x + w / 2 - cardW / 2); cy = y + h + M; }
      else if (y - TOP - M >= cardH) { cx = clampX(x + w / 2 - cardW / 2); cy = y - M - cardH; }
      else { cx = (vw - cardW) / 2; cy = fl - cardH - 4; }
      cx = clampX(cx);
      const orb = $(".muse-launch .muse-orb"), o = orb && orb.getBoundingClientRect();
      if (o && o.width && cx < o.right + 8 && cx + cardW > o.left - 8 && cy < o.bottom + 8 && cy + cardH > o.top - 8) cy = Math.max(TOP, o.top - 12 - cardH);
      card.style.left = `${Math.round(cx)}px`;
      card.style.top = `${Math.round(cy)}px`;
    }
    const loop = now => { moveDot(now || performance.now()); draw(); raf = on || flight ? requestAnimationFrame(loop) : 0; };
    onFrame.push(() => { if (!raf) { moveDot(performance.now()); draw(); } });
    const measure = () => { cardW = card.offsetWidth; cardH = card.offsetHeight; };
    onResize.push(() => { if (!on || !cur) return; measure(); cur.side = cur.mode === "wide" ? "" : cur.mode === "over" ? roomSide(cur.el) : sideOf(cur.el); draw(true); moveDot(performance.now()); });

    // under (or over) the stop when both fit on screen, so the card never sits on the words beside it; else beside the
    // stop when the screen has room on its left or right
    const sideOf = el => {
      const r = el.getBoundingClientRect(), left = r.left - PAD - M * 2, right = innerWidth - r.right - PAD - M * 2;
      if (r.height + PAD * 2 + R * 2 + cardH + M * 2 + TOP <= innerHeight) return "";
      const side = Math.max(left, right) >= cardW ? (right >= left ? "right" : "left") : "";
      // never on the project's title or buttons beside the stop: then the card goes under it (a phone keeps its Try it in view)
      return side && covers(el, side) ? "" : side;
    };
    const covers = (el, side, buttonsOnly) => { // buttonsOnly: the project's buttons stay clear, its words may sit under the card
      const w = cardW || Math.min(360, innerWidth - 32), r = el.getBoundingClientRect(), x = side === "right" ? r.right + PAD + M : r.left - PAD - M - w, yc = r.top + r.height / 2, h = cardH || 200;
      const c = { left: x, right: x + w, top: yc - h / 2, bottom: yc + h / 2 }, scr = el.closest(".screen") || document.body;
      const rects = [...(buttonsOnly ? [] : $$("h1, h2", scr)).map(h => { const g = document.createRange(); g.selectNodeContents(h); return g.getBoundingClientRect(); }),
        ...$$(".acts > *", scr).map(a => a.getBoundingClientRect())];
      return rects.some(b => b.width && b.left < c.right && c.left < b.right && b.top < c.bottom && c.top < b.bottom);
    };
    function bringIntoView() {
      if (cur.fixed) return;
      const r = cur.el.getBoundingClientRect(), room = floorY() - TOP - (cur.side ? 0 : cardH + M);
      let y = scrollY + r.top - TOP - PAD - R * 2; // a little headroom for the dot on top
      if (r.height + PAD * 2 + R * 2 < room) y -= (room - r.height - PAD * 2 - R * 2) / 2; // it fits: centre it in the free space
      else if (cur.end) y += r.height + PAD * 2 + R * 2 - room; // too tall, and what matters is at its bottom: that stays in view, the card under it
      y = Math.max(0, Math.min(Math.round(y), document.documentElement.scrollHeight - innerHeight));
      if (Math.abs(y - scrollY) > 3) scrollTo({ top: y, behavior: reduce.matches || capture ? "instant" : "smooth" });
    }
    // the page can still move under a stop after the scroll starts (its fade-up, a late image), so the spot is checked
    // again twice as it settles
    let settleTimers = [];
    const settle = () => { settleTimers.forEach(clearTimeout); settleTimers = [700, 1400].map(ms => setTimeout(() => { if (on && cur) bringIntoView(); }, ms)); };
    function show(j, dir) {
      while (j >= 0 && j < steps.length && !usable(j)) j += dir;
      if (j < 0) return;
      if (j >= steps.length) { end(true); return; }
      i = j;
      const go = () => {
        const s = steps[j];
        titleEl.textContent = s.title;
        textEl.innerHTML = s.html;
        dots.forEach((d, n) => d.classList.toggle("is-on", n === j));
        const final = j === last();
        back.hidden = j === first();
        next.textContent = final ? "Done" : "Next";
        quit.setAttribute("aria-label", final ? "Done, close the tour" : "End the tour");
        card.style.width = ""; // the standard card; stretch() may widen it for this stop
        measure(); // this stop's card, so the target is picked for the room it really needs
        let el = usable(j), side = null, mode = "";
        const wider = stretch(j, el);
        if (wider) ({ el, side, mode } = wider);
        cur = { ...s, el, anchor: s.dot ? seen($(s.dot)) : null, fixed: pinned(el), rad: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 8, side: "", mode };
        cur.side = side !== null ? side : sideOf(el);
        bringIntoView();
        settle();
        draw();
        sitting = null;
        fly(perch, () => { // the card speaks once the dot has landed
          sitting = perch;
          draw();
          card.classList.remove("is-away");
        });
      };
      const shownCard = !card.classList.contains("is-away");
      card.classList.add("is-away");
      if (shownCard && !reduce.matches && !capture) setTimeout(go, 160); else go();
    }

    function start(how = "offer", at = 0) {
      if (!steps.some((s, j) => usable(j))) return;
      if (!on) {
        on = true; method = how; shown = null;
        lastFocus = document.activeElement;
        const mi = $("[data-muse]"); if (mi) mi.classList.add("is-seen"); // mi stays in the corner from now on, even on the splash
        if (ui.closeChat) ui.closeChat(true);
        if (ui.closeMenu) ui.closeMenu();
        if (!flight) { dp = home(); place(); }
        box.hidden = false;
        root.classList.add("is-touring", "tour-dot-out");
        requestAnimationFrame(() => box.classList.add("is-on"));
        setTimeout(() => box.classList.add("is-on"), 60);
        document.dispatchEvent(new CustomEvent("tour:start", { detail: { method: how } }));
        setTimeout(() => next.focus({ preventScroll: true }), 80);
        if (!raf) raf = requestAnimationFrame(loop);
      }
      show(Math.max(0, Math.min(steps.length - 1, at)), 1);
    }
    function end(done) {
      if (!on) return;
      on = false;
      sitting = null;
      box.classList.remove("is-on");
      card.classList.add("is-away");
      root.classList.remove("is-touring");
      document.dispatchEvent(new CustomEvent("tour:end", { detail: { completed: !!done, section: cur ? cur.id : "", method } }));
      const f = lastFocus && lastFocus.isConnected && !lastFocus.closest(".muse-panel") && lastFocus !== document.body ? lastFocus : $(".muse-launch");
      if (f && f.focus) f.focus({ preventScroll: true });
      fly(home, () => { // back onto the i
        root.classList.remove("tour-dot-out");
        box.hidden = true;
        dp = null;
        dot.classList.remove("is-land");
        if (ui.museSay) ui.museSay(done ? "That’s the tour. Ask me anything." : "");
      });
    }

    next.addEventListener("click", () => (i === last() ? end(true) : show(i + 1, 1)));
    back.addEventListener("click", () => show(i - 1, -1));
    quit.addEventListener("click", () => end(i === last()));
    document.addEventListener("keydown", e => {
      if (!on) return;
      if (e.key === "Escape") { e.preventDefault(); end(i === last()); return; }
      const here = document.activeElement;
      if (here && here !== document.body && !card.contains(here)) return; // arrows inside the page stay theirs
      if (e.key === "ArrowRight") { e.preventDefault(); if (i === last()) end(true); else show(i + 1, 1); }
      if (e.key === "ArrowLeft" && i > first()) { e.preventDefault(); show(i - 1, -1); }
    });

    ui.tour = { start, end, active: () => on };
    const q = new URLSearchParams(location.search);
    if (capture && q.has("tour")) start("qa", Math.max(0, (parseInt(q.get("tour"), 10) || 1) - 1));
  });

  /* ---------------------------------------------------------------- Matias's AI
     [data-muse]: the mi mark in the corner, its dot alive. The bubble says what mi can do; a click opens a chat that
     answers as Matias. The answers come from the small server in worker/ (data-endpoint is its /chat URL), which holds
     the facts and the model. Empty endpoint: it says it isn't connected and points to his email, so nothing fake ever
     answers as him. The conversation stays in this tab (sessionStorage) and is never sent to analytics.
     data-base: the path from this page to the site root, for links in answers (work/..., the resume). */
  feature("muse", () => {
    const box = $("[data-muse]");
    if (!box) return;
    const launch = $(".muse-launch", box), panel = $(".muse-panel", box), log = $(".muse-log", box);
    const form = $(".muse-form", box), input = $(".muse-in", box), sendBtn = $(".muse-send", box);
    const chipsBox = $(".muse-chips", box), statusText = $(".muse-status-text", box), closeBtn = $(".muse-x", box);
    const big = $(".muse-launch .muse-char", box);
    const small = big.cloneNode(true);
    $(".muse-orb-sm", box).appendChild(small);
    const endpoint = (box.dataset.endpoint || "").trim();
    const base = box.dataset.base || "";
    const EMAIL = "matiasindacochea@outlook.com";
    const say = {
      offline: `I’m not connected yet. Email me at ${EMAIL} and the real me will reply within a day.`,
      error: `I can’t answer right now. Email me at ${EMAIL}, I reply within a day.`,
      busy: `Lots of questions at once. Try again in a minute, or email me at ${EMAIL}.`,
    };
    const MOVES = ["mv-hop", "mv-tour", "mv-spark", "mv-double", "mv-orbit"], STATES = [...MOVES, "is-typing"];
    const MOVE_ENDS = ["mvHopDot", "mvTourDot", "mvSparkShape", "mvDoubleDot", "mvOrbitDot"];
    const pose = (svg, st) => { STATES.forEach(c => svg.classList.toggle(c, c === st)); };
    const move = (svg, name) => { pose(svg, ""); void svg.getBoundingClientRect(); svg.classList.add(name); }; // restart the move
    const hop = svg => move(svg, "mv-hop");
    [big, small].forEach(svg => svg.addEventListener("animationend", e => { if (MOVE_ENDS.includes(e.animationName)) MOVES.forEach(m => svg.classList.remove(m)); }));
    // answering: the dot bounces around the letters; when the answer is done it finishes the lap and lands back on the i
    let settleTimer = 0;
    const typing = on => {
      clearTimeout(settleTimer);
      if (on) { delete small.dataset.settle; pose(small, "is-typing"); return; }
      small.dataset.settle = "1";
      settleTimer = setTimeout(() => { delete small.dataset.settle; pose(small, ""); }, 2100);
    };
    small.addEventListener("animationiteration", e => {
      if (e.animationName === "typeDot" && small.dataset.settle) { clearTimeout(settleTimer); delete small.dataset.settle; pose(small, ""); }
    });

    // the bubble: one line per move (the sparkle goes with AI, the karaoke tour over the letters with the tour; a click on
    // that line starts the tour). It runs through its lines once, then rests on the greeting.
    const ASK = [["Hi! I’m mi, Matias’s AI", "mv-hop"], ["Want a tour of my portfolio?", "mv-tour", "tour"], ["Ask how I design", "mv-double"],
      ["Ask how I work with AI", "mv-spark"], ["Ask how I prototype", "mv-hop"], ["Ask what I’m looking for next", "mv-orbit"]];
    let saying = ""; // "tour" while the bubble asks about the tour
    // mi's name in his violet wherever it introduces itself (only after "I’m" or "called", so Spanish "mi" stays plain)
    const nameMi = html => html.replace(/(I(?:&#39;|’|')m|called) mi\b/g, '$1 <span class="mi-name">mi</span>');
    // project names wear their project's accent in answers, so the reader never loses the thread
    const PROJECT_TAGS = [["Offerboard", "p-offerboard"], ["AI Native iOS", "p-aiios"], ["Arriba Perú", "p-arriba"], ["Arriba Peru", "p-arriba"], ["Halo", "p-halo"], ["Scowtt", "p-scowtt"]]
      .map(([name, cls]) => [new RegExp(`\\b${name}(?![\\wà-ÿ])`, "g"), `<span class="${cls}">${name}</span>`]);
    const tagProjects = html => PROJECT_TAGS.reduce((h, [re, tag]) => h.replace(re, tag), html);
    const hiddenNow = () => getComputedStyle(box).visibility === "hidden"; // the splash hides mi until it has scrolled away
    let d = 0, doingTimer = 0, swapTimer = 0, rested = false, quietTimer = 0;
    const setLine = (text, kind) => { statusText.innerHTML = nameMi(text); saying = kind || ""; };
    const cycle = () => {
      clearTimeout(doingTimer);
      if (rested || box.classList.contains("is-open") || document.hidden || root.classList.contains("is-touring")) return; // the tour resumes it
      if (hiddenNow()) { doingTimer = setTimeout(cycle, 1200); return; } // waits until the splash has scrolled away
      if (finePointer.matches && launch.matches(":hover")) { doingTimer = setTimeout(cycle, 1500); return; } // never changes under a click
      if (!quietTimer) quietTimer = setTimeout(() => box.classList.add("is-quiet"), 13000); // it steps back once it has offered the tour, so it never covers the page for long
      const lines = ui.tour ? ASK : ASK.filter(l => l[2] !== "tour");
      if (d >= lines.length) { // one pass done: back to the greeting, and rest
        rested = true;
        move(big, "mv-hop");
        statusText.classList.add("is-swap");
        swapTimer = setTimeout(() => { setLine(lines[0][0], lines[0][2]); statusText.classList.remove("is-swap"); }, 480);
        return;
      }
      const [text, step, kind] = lines[d];
      move(big, step);
      d++;
      if (statusText.textContent.trim() === text) { saying = kind || ""; doingTimer = setTimeout(cycle, 5600); return; } // the line is already showing
      statusText.classList.add("is-swap");
      swapTimer = setTimeout(() => { setLine(text, kind); statusText.classList.remove("is-swap"); }, 480); // swaps near the top of the hop
      doingTimer = setTimeout(cycle, 5600);
    };
    if (!reduce.matches && !capture) { setTimeout(cycle, 1600); document.addEventListener("visibilitychange", () => { if (!document.hidden) cycle(); }); }
    else setTimeout(() => box.classList.add("is-quiet"), 13000);

    // the conversation (this tab only)
    let msgs = [];
    try { msgs = JSON.parse(sessionStorage.getItem("mi-ai-chat") || "[]").filter(m => m && m.role && m.content).slice(-12); } catch { msgs = []; }
    const save = () => { try { sessionStorage.setItem("mi-ai-chat", JSON.stringify(msgs.slice(-12))); } catch { /* private mode */ } };
    const LABELS = { "work/offerboard/": "the Offerboard case study", "work/halo/case-study.html": "the Halo case study", "work/arriba-peru/": "the Arriba Perú case study",
      "work/ai-native-ios/": "the AI Native iOS case study", "work/scowtt/": "the Scowtt case study",
      "assets/docs/Matias-Indacochea-Resume.pdf": "my resume" };
    // section links in answers (the persona names #contact; older names still land): each name goes to the first of its
    // ids that exists on this page, else it stays plain text. #process and #how-i-work were the old How I work, now #how;
    // #experience was the old job list, now the timeline in #about.
    const SECTION_IDS = { contact: ["contact"], work: ["work"], projects: ["work"], about: ["about"], experience: ["experience", "about"],
      process: ["process", "how"], "how-i-work": ["how-i-work", "how"], how: ["how"], system: ["system"] };
    const SECTION = {};
    Object.keys(SECTION_IDS).forEach(k => { const id = SECTION_IDS[k].find(x => document.getElementById(x)); if (id) SECTION[k] = id; });
    const PAGE = "(work\\/(?:offerboard\\/|halo\\/case-study\\.html|arriba-peru\\/|ai-native-ios\\/|scowtt\\/)|assets\\/docs\\/Matias-Indacochea-Resume\\.pdf)";
    const SITE = "(?:https?:\\/\\/(?:www\\.)?matiasindacochea\\.com\\/)?";
    const escapeHtml = t => t.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    // a markdown link, [words](target): a known page or section keeps the words as its link text, anything else is just the words
    const mdLink = (m, label, target) => {
      const path = (target.match(new RegExp(`^${SITE}${PAGE}$`)) || [])[1], sec = (target.match(/^#([\w-]+)$/) || [])[1];
      if (path) return `<a href="${base}${path}">${label}</a>`;
      if (sec && SECTION[sec]) return `<a href="#${SECTION[sec]}">${label}</a>`;
      return label;
    };
    const linkify = t => escapeHtml(t)
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, mdLink)
      .replace(new RegExp(`(^|[^"\\w/>])${SITE}${PAGE}`, "g"), (m, pre, path) => `${pre}<a href="${base}${path}">${LABELS[path] || path}</a>`)
      .replace(/(^|[\s(])#(contact|work|projects|about|experience|process|how-i-work|how|system)\b/g, (m, pre, id) => (SECTION[id] ? `${pre}<a href="#${SECTION[id]}">${id}</a>` : `${pre}${id}`))
      .replace(/\b([\w.+-]+@[\w-]+\.[\w.-]+\w)\b/g, '<a href="mailto:$1">$1</a>')
      .replace(/\b(?:https?:\/\/)?(?:www\.)?(linkedin\.com\/in\/[\w-]+)\/?/g, '<a href="https://www.$1" target="_blank" rel="noopener">LinkedIn</a>');
    // short paragraphs, and "- " lines become a real list; no dash-as-punctuation
    const line = t => tagProjects(nameMi(linkify(t.replace(/ [-–—] /g, ", "))));
    const render = (el, text) => {
      el.innerHTML = text.split(/\n{2,}/).map(block => {
        let html = "", items = [];
        const flush = () => {
          if (!items.length) return;
          const tail = items[items.length - 1].match(/^(.*[.!])\s+([A-Z][^.!?]*\?)$/); // a question stuck to the last bullet goes under the list
          if (tail) items[items.length - 1] = tail[1];
          html += `<ul>${items.map(i => `<li>${line(i)}</li>`).join("")}</ul>` + (tail ? `<p>${line(tail[2])}</p>` : "");
          items = [];
        };
        block.split("\n").forEach(l => {
          const item = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)/);
          if (item) items.push(item[1]);
          else { flush(); if (l.trim()) html += `<p>${line(l)}</p>`; }
        });
        flush();
        return html;
      }).join("");
    };
    const add = (role, text) => {
      const el = document.createElement("div");
      el.className = `muse-msg ${role === "user" ? "me" : "ai"}`;
      if (text) render(el, text);
      log.appendChild(el);
      log.scrollTop = log.scrollHeight;
      return el;
    };
    msgs.forEach(m => add(m.role, m.content));

    // suggestions, most relevant first (their order in the markup): four on open, three fresh ones after each answer;
    // the tour is always on offer, on top of the questions
    const pickChips = () => {
      const asked = new Set(msgs.filter(m => m.role === "user").map(m => m.content.trim().toLowerCase()));
      let left = msgs.length ? 3 : 4;
      $$(".muse-chip", box).forEach(c => {
        if (c.hasAttribute("data-tour")) { c.hidden = !ui.tour; return; }
        const show = left > 0 && !asked.has(c.textContent.trim().toLowerCase()); c.hidden = !show; if (show) left--;
      });
      chipsBox.hidden = !$$(".muse-chip:not([hidden])", box).length;
    };
    pickChips();

    let busy = false;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    // "give me a tour", "show me around"...: no need to ask the server, mi just starts it
    const TOUR_ASK = /\b(?:tours?|show me around|look around|guide me|recorrido)\b|walk me through (?:the|your|this) (?:site|website|portfolio|page)/i;
    async function ask(question, method = "typed") {
      const text = question.trim().slice(0, 600);
      if (!text || busy) return;
      document.dispatchEvent(new CustomEvent("mi:ask", { detail: { method } })); // analytics counts the question, never its text
      if (ui.tour && TOUR_ASK.test(text)) {
        const reply = "Let’s go. Follow my dot.";
        input.value = "";
        add("user", text); add("ai", reply);
        msgs.push({ role: "user", content: text }, { role: "assistant", content: reply });
        save();
        setTimeout(() => ui.tour.start("typed"), 700);
        return;
      }
      busy = true; sendBtn.disabled = true; chipsBox.hidden = true; input.value = "";
      add("user", text);
      msgs.push({ role: "user", content: text });
      const bubble = add("ai", "");
      bubble.classList.add("is-typing");
      typing(true);
      const t0 = Date.now();
      let out = "";
      try {
        if (!endpoint) { await sleep(700); throw Object.assign(new Error("offline"), { say: say.offline }); }
        const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: msgs.slice(-12) }) });
        if (res.status === 429) throw Object.assign(new Error("busy"), { say: say.busy });
        if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
        const reader = res.body.getReader(), dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const parts = buf.split("\n\n"); buf = parts.pop();
          for (const part of parts) {
            const ln = part.trim();
            if (!ln.startsWith("data:")) continue;
            const data = ln.slice(5).trim();
            if (data === "[DONE]") continue;
            let t = "";
            try { t = JSON.parse(data).t || ""; } catch { /* partial */ }
            if (!t) continue;
            if (!out && Date.now() - t0 < 700) await sleep(700 - (Date.now() - t0)); // even an instant reply shows mi typing for a moment
            out += t; render(bubble, out); log.scrollTop = log.scrollHeight;
          }
        }
        if (!out.trim()) throw new Error("empty");
        msgs.push({ role: "assistant", content: out.trim() });
        save();
      } catch (err) {
        msgs.pop(); // the question goes unanswered, so it isn't sent again as history
        render(bubble, err.say || say.error);
      }
      bubble.classList.remove("is-typing");
      typing(false);
      busy = false; sendBtn.disabled = false;
      pickChips();
      log.scrollTop = log.scrollHeight;
    }

    // open and close
    let lastFocus = null;
    const open = () => {
      if (ui.tour && ui.tour.active()) ui.tour.end(true);
      lastFocus = document.activeElement;
      clearTimeout(doingTimer);
      box.classList.add("is-seen");
      panel.hidden = false;
      document.dispatchEvent(new CustomEvent("mi:open")); // analytics: ai_chat_open
      if (phone.matches) root.classList.add("mi-lock"); // the chat fills the screen on phones: the page stays put under it
      requestAnimationFrame(() => box.classList.add("is-open"));
      launch.setAttribute("aria-expanded", "true");
      hop(small);
      setTimeout(() => input.focus({ preventScroll: true }), 260);
      log.scrollTop = log.scrollHeight;
    };
    const close = quiet => { // quiet: the tour takes over, so focus stays put
      box.classList.remove("is-open");
      root.classList.remove("mi-lock");
      launch.setAttribute("aria-expanded", "false");
      setTimeout(() => { if (!box.classList.contains("is-open")) panel.hidden = true; }, 350);
      if (quiet === true) { /* the tour moves focus itself */ }
      else if (lastFocus && lastFocus.focus && lastFocus !== document.body && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); else launch.focus({ preventScroll: true });
      if (!reduce.matches && !capture) doingTimer = setTimeout(cycle, 1200);
    };
    launch.addEventListener("click", e => {
      // the bubble asking "Want a tour of my portfolio?" is the yes: a click on it starts the tour (the mark still opens the chat)
      if (!box.classList.contains("is-open") && saying === "tour" && ui.tour && e.target.closest(".muse-status") && !box.classList.contains("is-quiet")) {
        ui.tour.start("bubble");
        return;
      }
      if (box.classList.contains("is-open")) close(); else open();
    });
    closeBtn.addEventListener("click", () => close());
    document.addEventListener("keydown", e => {
      if (!box.classList.contains("is-open")) return;
      if (e.key === "Escape") { close(); return; }
      // full screen on phones: Tab stays inside the chat
      if (e.key === "Tab" && phone.matches) {
        const f = $$("button:not([hidden]):not([disabled]), input, a[href]", panel).filter(el => el.getClientRects().length && !el.closest("[hidden]"));
        if (!f.length) return;
        const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
        else if (!panel.contains(document.activeElement)) { e.preventDefault(); a.focus(); }
      }
    });
    form.addEventListener("submit", e => { e.preventDefault(); ask(input.value, "typed"); });
    $$(".muse-chip", box).forEach(c => c.addEventListener("click", () => (c.hasAttribute("data-tour") ? ui.tour && ui.tour.start("suggestion") : ask(c.textContent, "suggestion"))));
    ui.openChat = open;
    ui.closeChat = quiet => { if (box.classList.contains("is-open")) close(quiet); };
    // the bubble says something for a moment (the tour's goodbye), then goes back to the greeting or its lines
    ui.museSay = text => { // no text: just pick the lines back up
      if (box.classList.contains("is-open")) return;
      clearTimeout(doingTimer); clearTimeout(swapTimer);
      if (text) {
        box.classList.remove("is-quiet");
        statusText.classList.remove("is-swap");
        statusText.innerHTML = nameMi(escapeHtml(text));
        saying = "";
        if (!reduce.matches) move(big, "mv-hop");
        if (phone.matches) setTimeout(() => box.classList.add("is-quiet"), 6000);
        // after the goodbye, back to the greeting
        setTimeout(() => { if (box.classList.contains("is-open") || root.classList.contains("is-touring")) return;
          if (rested || reduce.matches || capture) setLine(ASK[0][0], ASK[0][2]); }, 6000);
      }
      if (!reduce.matches && !capture && !rested) doingTimer = setTimeout(cycle, text ? 6000 : 1600);
    };
    log.addEventListener("click", e => { const a = e.target.closest("a[href^='#']"); if (a) close(); }); // a section link: get out of the way
  });

  /* ---------------------------------------------------------------- the loop */
  let ticking = false;
  const runFrame = () => {
    ticking = false;
    onFrame.forEach(fn => { try { fn(); } catch (err) { console.error("[mi] frame:", err); } });
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(runFrame); } }, { passive: true });
  addEventListener("resize", () => {
    onResize.forEach(fn => { try { fn(); } catch (err) { console.error("[mi] resize:", err); } });
    runFrame();
  });
  runFrame();
  root.dataset.mi = failed.length ? "errors" : "ok";
  if (failed.length) root.dataset.miErrors = failed.join(",");
})();
