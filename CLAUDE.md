# Matias Indacochea · Portfolio

Static site (HTML, CSS, vanilla JS, no build step) for Matias Indacochea, UI/UX & product designer.
Five products (Offerboard, Halo, Arriba Perú, AI Native iOS, Scowtt, in that order: Matias's call, 2026-11-23),
each a working product that lives in its own GitHub repo (github.com/Indo1919) and is mirrored into `work/<slug>/`.
Design bar: Apple-level polish, light design, one idea per screen, floating centered pill nav (homepage since
2026-12-04; the local `DESIGN.md` is the rulebook and isn't published).

## Start every session with

```bash
git pull                          # GitHub's sync bot commits to work/ on its own; get those first
python3 tools/sync.py --check     # projects behind GitHub, hand edits in work/, stale summaries, broken embed hooks
python3 tools/check.py            # links, images, anchors, registry, counts, TODOs, and a real-browser script test
```

Fix what they report before other work. **Run `tools/check.py` again before every commit**: GitHub runs it
too, and won't publish while it fails (the last good version stays live).

## Rules

1. **Never edit `work/<slug>/` by hand.** It is a mirror of the project repo. Change the project in its
   repo, then `python3 tools/sync.py`. The only local additions (portfolio bar script, old-portfolio
   links pointed home) are re-applied by sync automatically.
2. **No invented facts.** Every claim, number, quote and role on the site must come from the project
   pages in `work/`, the résumé (`assets/docs/Matias-Indacochea-Resume.pdf`), or Matias's notes in
   `~/Desktop/IID Senior S2/matias-archive/`. Never fabricate metrics, outcomes, research or quotes.
   `FACTS.md` (local, not published) is the checked fact sheet and wins conflicts; Offerboard facts trace to
   `~/Developer/job-hq`. `work/` can lag the project repos until they're pushed and synced, so check a project's own
   repo for its newest case study.
3. **Voice:** written for recruiters and hiring managers at companies of any size, corporate included.
   Visible copy, alt text and aria labels never use the first person (I, I'm, my, me, mine, myself), except inside
   quotes and in mi's own lines (the chat and the tour text: mi speaks in first person as Matias's stand-in).
   Outcome first, confident and concrete, no hedging or hype; back every claim with a fact. Short sentences, no jargon,
   no generic adjectives, no em-dash flourishes. Labels say "Resume" (no accents). Never say Offerboard took "8 days".
   Scowtt is a predictive ad optimization platform: no "AI that books meetings" claims about today's Scowtt.
   Match the copy already on the page.
4. **One registry.** `assets/data/projects.json` is the list of projects, in display order. The case-study
   bar, sync and screenshots all read it.
5. **Verify visually after any visual change** (see QA below). Don't call it done from the code alone.
6. **Keep the safety nets intact** (see "How it stays unbreakable"): new features go inside `feature()`,
   new live phones get a poster image, new projects start with `tools/new_project.py --registry-only`.
7. Commit or push only when Matias asks.

## Map

| Path | What it is |
|---|---|
| `index.html` | The whole homepage. In order: the nav pill (`.nav`) and the product progress marks (`nav.prog`), `#top` splash (name, availability, schools, the ring of product tiles), `#work` Selected work (proof line and the shelf of product cards), one `<article class="proj">` per product (`#offerboard`, `#halo`, `#arriba`, `#aiios`, `#scowtt`: a gray product screen, then a white overview screen: the problem in one line and four steps from start to result, one marked as the turning point), `#system` (Offerboard's design system), `#how` (Process: six moves with evidence, then the table of what changed each project's course), `#about`, `#contact`, footer, then mi (`[data-muse]`) and mi's tour stops (`[data-tour-steps]`) |
| `assets/css/home.css` | The homepage: tokens (`:root`), then screens in page order, then breakpoints, then a last block (the product overviews, Process's move cards, About, and the Offerboard short-window fix) that overrides earlier rules: edit the About timeline, skills list and Offerboard trio there |
| `assets/js/home.js` | The homepage's features: capture, menu, try-it (live prototypes in place), progress (marks and nav state), shelf-focus (keeps a Tab-focused shelf card in view), reveal (fade-ups) |
| `assets/css/mi.css`, `assets/js/mi.js` | mi, Matias's AI: the character in the corner, its chat ("muse") and its tour ("tour") |
| `assets/img/home/` | Every homepage image (product stills, device frames, icons, the overview and move-card stills copied from the case studies), in the sizes the page's `srcset`s name. Never point the homepage at `work/<slug>/cs/`: the sync replaces that folder |
| `assets/css/site.css` | The old homepage's stylesheet; `brand/index.html` still loads it. Don't restyle it for the homepage |
| `assets/js/site.js` | The old homepage's script. No page loads it; kept because `tools/screenshots.py` reads its `EMBED_CSS` |
| `assets/js/analytics.js` | Google Analytics 4: the measurement ID and every custom event (see Analytics below) |
| `assets/js/return.js` | The bar injected into every case study: "Back to portfolio", prev/next, all-projects menu. Reads `projects.json` |
| `assets/data/projects.json` | Project registry: slug, name, anchor, accent, repo, files to mirror, pages to inject, screenshot recipes, live-prototype hooks (`embeds`), and `page` when a project's folder opens on its app rather than its case study (Halo: `case-study.html`; the case-study bar and the homepage links use it) |
| `work/<slug>/` | Mirrored case studies. `work/sync.json` records commits, file fingerprints and review state |
| `brand/index.html` | Identity guidelines for the "mi" mark |
| `assets/logo/` | Mark, icons, favicons, lockups. SVGs come from `tools/logo.py`; the homepage's light favicons are `mi-icon-home.svg`, `favicon-home-32.png`, `apple-touch-icon-home.png` |
| `assets/img/` | The share image, the App Store badge, and the old homepage's project screenshots (from `tools/screenshots.py`) |
| `worker/` | Matias's AI: the Cloudflare Worker behind the homepage chat (guards and safety in `src/index.js`, deploy steps in its README; the persona is `assets/data/persona.txt`). Not published |
| `tools/` | `check.py` (site check; `tour-hit.html` is its tour click test), `sync.py`, `new_project.py`, `screenshots.py`, `review.py`, `logo.py`, shared `chrome.py`, render templates |
| `.github/workflows/sync-and-publish.yml` | On GitHub: syncs projects every 30 min, runs `check.py`, publishes only the site files to Pages |

## Recipes

### Matias changed a project
```bash
python3 tools/sync.py                 # pulls it, reports which files changed
python3 tools/sync.py --check         # shows [review] if the homepage summary may be stale
```
For a `[review]` item: read the updated page in `work/<slug>/`, then check that project's words and stills on the
homepage against it (its shelf card in `#work`, its `<article class="proj">`, its row in `#how`, its tour stop) and
replace any still in `assets/img/home/` that no longer matches. Then `python3 tools/sync.py --mark-reviewed <slug>`.
(`tools/screenshots.py <slug>` still renders the old homepage's screenshots into `assets/img/` from the `shots` in
`projects.json`; no page loads those since 2026-12-04.)
Once the site is on GitHub, the workflow does the sync part on its own; the review part still needs you.

### Change the domain
1. DNS at the new registrar (records as above) and the new domain in this repo's Settings → Pages.
2. Set `"site"` in `assets/data/projects.json`, then run `python3 tools/check.py`: it lists every canonical link,
   `og:url`, `og:image` and JSON-LD `url` (in `index.html` and `brand/index.html`) still on the old address.

### Edit homepage copy
Edit `index.html` directly. One idea per screen (`section.screen`; `.gray` alternates with white):
- **Splash** (`#top`): availability line, name, "UI/UX & product designer.", the three schools, and the logo ring
  (`.orb`): one tile per product plus Job Search HQ with the mi mark, each a link to its screen (`href="#anchor"`),
  turning slowly unless reduced motion is on.
- **Selected work** (`#work`): the proof line ("Shipped Offerboard on the App Store. Designed Scowtt for scale before
  its $12M Series A.") and the shelf (`<ol class="shelf">`): one `<a class="pc" href="#anchor">` card per product,
  in registry order, with its icon, name, one line and a device still.
- **One screen per product** (`<article class="proj" id="anchor" style="--c:…">`, `--c` is the project color):
  the gray product screen has `.intro` (mark, number, title, one line, credit, an optional `.judg` line: "Not built",
  "AI rule"…) and `.acts` ("View case study" → `work/<slug>/`, or the registry's `page`; Offerboard's App Store badge;
  Halo's Live demo), and `.visual` (the product in its device). The white screen after it is the overview
  (`section.screen.ov`; Offerboard's keeps `id="ob-change"` for the ring's Job Search HQ tile): `p.label` Problem,
  `h3.ov-prob`, then `ol.jr` with four steps (`.jt` card + `p.jm` eyebrow + `p.jl` line). The turning point is
  `li.jtp`, with the project color on its dot and eyebrow and `p.jw` saying what changed and why. Eyebrows give the
  date where a source has one; the turning point's starts with `<b>Turning point</b>`, the last step's with
  `<b>Result</b>` (Scowtt has none: its last steps fall after the role). Keep each project's whole second screen at
  85 words or fewer, and date Offerboard's steps the way `FACTS.md` says.
  - Halo's film: `<a class="film" href="work/halo/film/halo-explainer-loop.mp4" data-film>` with a still.
  - Try it (`.tap[data-src]`, home.js "try-it"): Arriba Perú runs `work/arriba-peru/prototype.html?start=home` inside
    the Pixel at its own 412 dp width (`data-embed="android-app"` brings its status bar back inside the frame); AI
    Native iOS loads its case-study page at 1440x900 and shows only `#heroMount .ph-screen` (`data-crop`; if that page
    can't be read, it opens in a new tab). The still stays until the prototype has loaded. The hooks are listed
    under `embeds` in `projects.json`, so `sync.py --check` reports `[embed]` when a project update breaks one.
- **System** (`#system`, gray): Offerboard's tokens, components and accessibility checks feeding both apps.
- **Process** (`#how`, white; headline "How Matias works."): six move cards first (`ol.mv`: Listen, Define, Build,
  Test, Decide, Ship), each with real evidence from one project and, where a source splits it, what AI did and what
  Matias did (`p.mv-ai`). Then the table, titled `p.label.mx-l` "What changed course": `<table class="mx">`, one row
  per project, one column per
  kind of evidence (Others' input, Context changed, Self-critique, Overruled AI). A filled cell carries
  `data-c="<its column>"`, the label phones show. `check.py` fails on a project without a row, an empty row or a
  `data-c` that doesn't match its column.
- **About** (`#about`, gray): `.ab-top` (the headline, the industrial-design line and "Where it shows": three proofs
  linking to the projects), `.about-g` (the work and study timeline, bars placed with `--a`/`--b` as percentages of
  Jan 2024 – Jun 2027 (42 months, one month = 2.38%, year lines at 28.6% steps), beside supporting skills and facts), `.ab-more` (the Samantha Ly quote word for word, the Greenopia
  Overruled-AI card, the mark card to `brand/`). **Contact** (`#contact`): availability, location, Email and LinkedIn.
- The progress marks under the nav (`nav.prog`, one `<a href="#anchor" aria-label="NN Name">` per product) light up
  for the product on screen.
- Images: every `<img>` has `width`/`height` (no layout shift); every one below the splash also has `loading="lazy"
  decoding="async"` (the ring tiles in `#top` load at once). New images follow the same rule.

### Add a project
`python3 tools/new_project.py <slug> --name "…" --repo Indo1919/… --accent "#…" --registry-only` adds it to
`projects.json`, mirrors it and screenshots it. The homepage parts are hand-built: a shelf card, its
`<article class="proj">` screens, a progress mark, a `#how` row, a tour stop if it needs one, and counts like
"Five products". Without `--registry-only` the script stops before changing anything and lists these.
`check.py` fails until the shelf card, product screens and case-study link exist.

### Matias's AI, "mi" (the chat in the corner)
Its name is **mi** (Matias's call, 2026-10-15): the logo, it reads "me", and the character is its dot. Files:
`assets/js/mi.js` (features "muse" and "tour"), `assets/css/mi.css` (every selector starts with `.muse`, `.tour` or
`.mi-`), the markup at the end of `index.html`, the server in `worker/`, the facts in `assets/data/persona.txt`.
- **Look** (DESIGN.md): a quiet white round button with the ink mi mark and its flat violet dot, a light chat panel,
  no glass, glow or gradients, nothing that loops on its own. The button waits until the splash has scrolled away
  (`<body class="at-top">` ships in `index.html`; home.js "progress" removes it once the splash is gone (its observer's
  top margin, -90px, must stay larger than `#work`'s 84px phone `scroll-margin-top`, or mi stays hidden on Selected work), or at once if
  it can't watch; the inline `<head>` script removes it if home.js can't load). Only what shows takes a click (the orb,
  the bubble while it shows, the open chat): the launcher's box is as wide as the bubble and must never catch clicks
  meant for the page or the tour card (`pointer-events` in `mi.css`). It stays hidden until mi.js has run
  (`html[data-mi]`).
  The bubble runs through its lines once (`ASK` in mi.js, opening on "Hi! I'm mi, Matias's AI"), each with one short
  dot move, then rests. On phones the chat fills the screen. Reduced motion: nothing moves.
- **Chat:** answers as Matias, streamed from the worker (`data-endpoint` = its `/chat` URL). Open, close, Escape
  (focus returns to the button). No endpoint = it says it isn't connected and gives the email; nothing fake ever
  answers as him. The conversation stays in the visitor's tab (sessionStorage).
- **Chips** (`.muse-chip`, most relevant first: their order in the markup is the priority): "Give me a tour"
  (`data-tour`) is pinned first, then four questions when the chat opens and three fresh ones (never one already asked)
  after each answer. Each chip's text matches a `MODEL ANSWERS` question in the persona, so it gets that answer word for
  word; keep them in sync.
- **Links in answers:** a page path (`work/…`) or a section (`#contact`, `#work`, `#about`, `#how`, `#system`) becomes
  a link. Older names map to the new screens in `SECTION_IDS` (`#process` and `#how-i-work` → `#how`, `#experience` →
  `#about`, `#projects` → `#work`); anything unknown stays plain text. Persona words don't need to change for this.
- **Facts only.** The persona (the worker fetches it, cached 5 minutes): voice, honesty rules, interview playbook,
  model answers and every fact it may use. Professional only. When the site's facts change, update the persona too.
- **Short answers:** answer in the first sentence, one proof from the work, stop. 25 to 55 words, never over 70; the
  worker stops at the end of the sentence past 75 (`MAX_WORDS`). Close matches to a model answer get it as written.
- **Safety** (in the worker, before the model): a word list and Llama Guard catch rude, sexual or hateful messages;
  anyone who sounds in distress gets a kind reply with the 988 crisis line; prompt extraction gets a polite no.
- **Live since 2026-10-16:** the worker (`worker/src/index.js`, deployed by typing it into the Cloudflare editor) reads
  the persona from the live site, so a persona edit goes live with a normal push. Model: Workers AI by default; with
  the `ANTHROPIC_API_KEY` secret, Claude Haiku. Deploy steps in `worker/README.md`.
- **Tour** (feature "tour"): never starts on its own. Ways in: the bubble's "Want a tour of my portfolio?", the
  "Give me a tour" chip, or typing "tour" / "show me around" (answered in the browser, never sent to the worker).
  mi's dot hops out of the mark, flies to each stop while the page scrolls, and flies back at the end. Seven stops, in
  `<ol data-tour-steps>` (`data-target` gets the spotlight, `data-dot` is where the dot lands, `data-id` names it for
  analytics, the text is mi's, first person, facts from the page):
  1. `ring`: `#top .orb-wrap`
  2. `shelf`: `#work .shelf`
  3. `offerboard`: `#offerboard .intro || #offerboard .acts`, dot on `#offerboard .badge`
  4. `halo`: `#halo .film || #halo .film .play`
  5. `arriba`: `#arriba .live`, dot on `#arriba .tap`, `data-align="end"`
  6. `aiios`: `#aiios .live`, dot on `#aiios .tap`, `data-align="end"`
  7. `scowtt`: `#scowtt .win || #scowtt .pins`
  `A || B` falls back to B when A doesn't fit on screen with the card. A wide stop with room below or beside it keeps
  A and gets a wider card docked below, or beside it over the words but never over the buttons (Scowtt's console at
  1440x900); short screens (951x543, 382x580) fall back to B. `hint-fine` / `hint-touch` pick words for a mouse or a
  finger, `tour-wide` shows only over 700px. A missing target is skipped, and `check.py` fails on it. `check.py` also
  walks the tour at 1440x900, 1440x813, 1024x768, 951x543 and 390x844 (`tools/tour-hit.html`) and fails when a click on
  the card's Back or Next/Done would land on something else (it also fails if `tools/tour-hit.html` is missing). The dim is one
  SVG with a hole that lets clicks through. Arrows move, Esc ends. QA: `?capture&tour=7` holds stop 7 still.

### Remove or reorder a project
Change `projects.json`, then match `index.html` (shelf card, product screens and their numbers, progress mark,
`#how` row, tour stop, ring tile) and delete `work/<slug>/` if removed.

### Change the logo
Edit measurements in `tools/logo.py`, run it (writes `assets/logo/*.svg`). The inline `<symbol id="mi">`
in `index.html`, `brand/index.html`, `404.html` and `return.js` repeat the same path; update them too.
PNGs (favicon, Apple touch icon, lockups, `assets/img/og-image.png`) are rendered from `tools/*.html`
with headless Chrome (see `tools/chrome.py`): `tools/icons.html?src=<svg>&s=<px>` at that window size.

### Change the share image
`tools/og.html` (1200x630: light, the flat violet dot, name, "UI/UX & product designer.", availability, the five
products, schools). Render it with headless Chrome at `--window-size=1200,630` to `assets/img/og-image.png`, look at
it, and keep `og:image:alt` in `index.html` in step. `check.py` counts "Five working products" there too.

### Publish
Live at **https://matiasindacochea.com/** from repo `Indo1919/portfolio` (Pages source: GitHub Actions;
custom domain set in that repo's Settings → Pages, Enforce HTTPS on; no CNAME file needed with Actions).
- `Indo1919` is also Matias's school GitHub. Its other Pages sites (`manuscript`, and the original project
  sites at `indo1919.github.io/Halo/` etc.) stay on github.io on purpose. **Never** rename this repo back to
  `Indo1919.github.io` or give a repo with that name the custom domain: GitHub would move every Pages site on
  the account to matiasindacochea.com. The projects reach the domain as the mirrors in `work/`.
- Domain registrar and DNS: GoDaddy (4 A + 4 AAAA records to GitHub Pages at `@`, `www` CNAME →
  `indo1919.github.io`, TXT `_github-pages-challenge-Indo1919` for the domain verification on his GitHub
  account). GoDaddy emails Matias a one-time code for every DNS save; only he can enter it.
- This Mac's command-line git has **no GitHub credentials**. Commit locally; Matias pushes with GitHub
  Desktop (the repo is added there). `git pull` works without credentials.
- Every push and every 30 minutes the workflow: syncs the projects → runs `check.py` → commits any
  synced changes → publishes `index.html`, `404.html`, `brand/`, `work/`, `assets/` (not tools or notes).
  A red run means `check.py` failed: the old version stays live; read the log, fix, push again.
  The deploy step retries itself twice (30 s, then 90 s): since late Nov 2026 `deploy-pages` often can't see
  the artifact uploaded moments before it (actions/deploy-pages#451). Never retry by uploading again.
- For instant updates when a project changes, a project repo can send a `repository_dispatch` of type
  `project-updated` (needs a token with access to this repo). Otherwise it picks changes up within 30 min.

### Before 2026-12-04
The homepage before the light v5 redesign (dark scenes with callouts and six tabs, the "How I work" ring map, the
live preview sheet, `site.css` / `site.js` and their recipes) is backed up in `.review/cs-backup/live-pre-v5/`
(local only, gitignored: `index.html`, `CLAUDE.md`, `README.md`, the old tools and assets). Read that `CLAUDE.md`
before bringing any of it back.

## Analytics

Google Analytics 4, property "Matias Portfolio" (measurement ID `G-CXQW1Q5LL0`, web stream URL
https://matiasindacochea.com; the old myportfolio.com site still reports into it until it's retired, so filter
by hostname if needed). `assets/js/analytics.js` is the only place with the ID. Every page loads it, and
`return.js` loads it on every case study; `check.py` fails if one stops.
- **Accuracy:** it skips iframes (the live prototypes), local hosts (so `check.py` and previews never report), and
  Matias's own browsers: https://matiasindacochea.com/?no-analytics once per browser (`?analytics` undoes it).
  `?ga-debug` sends to Admin > DebugView; the active "Developer traffic" filter keeps those hits out of reports.
- **Events** (`link_location` is where the click was: `nav`, `progress`, `footer`, `work:<anchor>` or the section id):
  - `case_study_open` (project, link_location): a link into `work/<slug>/` (View case study, a link in mi's answers)
  - `project_jump` (project, link_location): a ring tile, shelf card or progress mark jumping to a product (a link to a
    screen inside a product counts as that product: the ring's Job Search HQ tile, `#ob-change`, is Offerboard)
  - `app_store_click` (project, link_location): an App Store link (Offerboard's badge)
  - `prototype_tap` (project, link_location): Try it (Arriba Perú, AI Native iOS) and Halo's Live demo
  - `film_play` (project, link_location): Halo's 36-second explainer
  - `resume_download` (link_location) and `contact_click` (method: email | phone | linkedin): key events
  - `section_view` (section): `work`, `work:<anchor>`, `ob-change`, `how`, `system`, `about`, `contact`, once each
  - `portfolio_bar_click` (action, project, destination): the bar at the bottom of a case study
  - `ai_chat_open` (mi.js sends `mi:open`) and `ai_chat_ask` (method: suggestion | typed, from `mi:ask`), never the text
  - `site_tour` (action: start | complete | exit; method: bubble | suggestion | typed; section: the stop's `data-id`)
  Parameters `project`, `link_location`, `method`, `section`, `action`, `destination` are registered custom
  dimensions. A new parameter needs a new custom dimension (Admin > Custom definitions).
- **GA settings already made:** key events `resume_download` and `contact_click` (once per session, no value);
  event data retention 14 months; enhanced measurement keeps page loads, scrolls, outbound clicks, file
  downloads and site search, with history-based page views and form interactions turned off (the homepage's
  #anchors would otherwise count as extra page views).
- Test changes locally the way they were built: fetch `analytics.js` in the preview, strip the local-host return
  and the Google library line, eval it, click things, and read `window.dataLayer`. Nothing is sent that way.

## QA

```bash
python3 -m http.server 4321                      # or the "portfolio" preview in .claude/launch.json
python3 tools/review.py --widths 1440,390        # full-page shots → .review/ (it first deletes .review/*.png)
```
Check 1440x900, 1024x768, 951x543 (a short laptop window), 390x844 and 382x580 through the whole page: no horizontal
scroll, nothing cut off, each screen one idea. `?capture` renders final states (no fade-ups, no turning ring);
`&from=<px>` starts the page lower. Also check the browser console, the phone menu (`?menu`), mi (open by click,
Escape, a chip; at most one live question per session of testing), the whole tour at 1440x900 and 390x844 (click
Next and Done with the mouse, not the keyboard: only a real click finds something sitting on top of them), Try it on
both prototypes, Halo's film, and a case study's bottom bar. The browser preview caches: add `&nc=2` after changing files.

## How it stays unbreakable

What a visitor sees never depends on everything working:
- **Scripts:** every feature in `home.js` and `mi.js` runs inside `feature("name", ...)`. One that throws is logged and
  skipped; the rest keep working. Features return early when their part of the page is missing. After start-up
  `html[data-portfolio]` is `ok`, or `errors` with `data-portfolio-errors="names"` (mi's own failures arrive as
  `mi:<name>`); `check.py` reads that in real Chrome. New features follow the same pattern.
- **Hidden-until-animated content:** `.rv` fade-ups only hide when `html.js` is set (never with reduced motion or in
  `?capture`), and the inline script in `<head>` adds `is-ready` after 3s; without the running observer
  (`html.rv-live`, set by home.js) that shows everything, so no screen can stay blank.
- **Images:** the same inline script marks any image that fails to load `.is-missing`, which hides it
  cleanly (no broken icon). `check.py` fails on any missing file or `srcset` size (and any `url()` in `home.css` or
  `mi.css`), so this should never reach the live site.
- **mi:** hidden until mi.js has run, so a blocked script never leaves a button that does nothing; never stuck hidden
  on the splash either (see the mi section).
- **Live prototypes:** each keeps its still until its page has loaded; if AI Native iOS's `data-crop` target isn't
  found, its page opens in a new tab instead. `sync.py --check` reports `[embed]` when a project update removes what a hook depends on.
- **Case-study bar:** if `projects.json` can't load, "Back to portfolio" still works (it goes to `#work`; `check.py`
  fails if a `#id` that `return.js` links to isn't on the homepage, and warns about case-study links to missing ones).
- **Publishing:** GitHub runs `check.py` before publishing; a failure keeps the last good version live.
- **Phones don't run out of memory:** never put `filter: blur()`, `mix-blend-mode` or a mask over shapes that move;
  a live prototype loads only after its Try it tap. Big images ship with smaller copies in `srcset`;
  `check.py` checks every size exists.

## Design system

- Tokens in `home.css :root`: `--bg #fff`, `--bg-2 #f5f5f7` (gray screens), `--bg-3 #e8e8ed`, ink `--ink #1d1d1f`,
  `--ink-2 #6e6e73`, `--ink-3 #86868b`, violet `--violet #8F81E5` (the mi dot) and `--violet-ink #5C4AAC` (violet text).
- **Color has a job:** a neutral canvas; violet only for mi and its dot; each product's `--c` on its own screens.
  Project colors: Offerboard `#1F7A45`, Halo `#C2410C`, Arriba Perú `#B42318`, AI Native iOS `#1F5FD1`, Scowtt `#6F6054`.
  No gradients, glows, glass or tinted pills (DESIGN.md).
- Type: system SF Pro with Inter fallback, tight tracking on display sizes. Use `&nbsp;` to keep the last two words of
  a heading together and `&#8209;` (non-breaking hyphen) where a hyphenated word must not split.
- Device frames: `.iphone` (iPhone 18 bezel), `.android` (Pixel 10; holds the live Arriba prototype), `.aiphone`
  (AI Native iOS), `.duo-c` (iPhone Duo's cover screen), web windows with `.wbar`.

## Gotchas

- Headless Chrome won't lay out windows narrower than about 500px and often doesn't exit on animated
  pages; `tools/chrome.py` handles both. Scroll-based captures come out blank, so screenshots start at a
  section by shifting the page (`?capture&from=<px>`).
- `sips -c H W --cropOffset 0 0` ignores zero offsets and crops from the center.
- GitHub's runners occasionally get no page back from headless Chrome (2026-10-07: every `[scripts]` line failed at
  once while the same files passed locally and on the next run). `check.py` now retries empty pages once, slowly.
  If a red run shows every `[scripts]` check failing together and nothing else, re-run it before hunting for a bug.
- `<use href="#mi">` inside an `<svg>`: the outer viewBox must be `0 0 112.5 95.04` (the symbol carries
  the real one), or the mark gets clipped.
- System Python is 3.9: no backslashes inside f-string expressions, no `match`.
- After changing `home.css`, `home.js`, `mi.css` or `mi.js`, bump the `?v=` on their links in `index.html` (and
  `site.css`'s in `brand/index.html` if that ever changes) so returning visitors don't get a cached copy.
- Edit CSS with exact string replacements, not broad regexes. A greedy regex once deleted a whole breakpoint block.

## Content rules (2026-11-23)

As the v5 homepage carries them:
- **One identity.** "UI/UX & product designer." under the name, one proof line in `#work` (Offerboard on the App Store;
  Scowtt designed for scale before its $12M Series A). Supporting skills sit in About. No generic adjectives.
- **Availability** (Matias, 2026-11-30): only "Available for full-time starting May 2027"; based in New York, open to
  relocating. It's on the splash, in Contact, in the share image (`tools/og.html`) and in the persona.
- **Offerboard** (his own product; code in `~/Developer/job-hq`, not on GitHub). The case study is its own repo,
  `~/Developer/Offerboard` → `Indo1919/Offerboard` (Matias publishes it with GitHub Desktop). Until that repo exists on
  GitHub, `work/offerboard/` was copied in locally (sync can't reach it yet; the first sync after publishing replaces it).
  Facts trace to the job-hq repo (counted 2026-11-23: 194 tokens, 23 kit components, 360 axe checks on 60 routes; first
  commit Nov 4, App Store Nov 12). Live with daily users (Matias, 2026-12-04).
- **App Store badge**: `assets/img/app-store-badge.svg` is Apple's official black badge, byte for byte. Never redraw,
  recolor, animate or crop it; keep it 40px+ tall with a quarter of its height clear around it. The footer carries
  Apple's trademark line.
- **Judgment over tools**: each product's overview (its turning point) and `#how` show where others' input, a changed context,
  self-critique or overruling AI changed the course. **Systems-minded, shown**: `#system`.
- Every claim needs a source in the local facts file (`FACTS.md`); leave out what no source supports.

## Facts and open questions

- Email on the site: `matiasindacochea@outlook.com` (from the résumé). Project pages and older notes use
  `matiasindacochea2004@gmail.com`. Ask which to keep before changing either.
- Phone (from the résumé, shown in the footer): (425) 785-2519, `tel:+14257852519`.
- LinkedIn: linkedin.com/in/matias-indacochea-104a54250 (behind a login wall; use the archive's About text).
- Based in New York, open to relocating (Matias, 2026-11-23). Parsons MPS Aug 2026 – May 2027.
- Scowtt dates: the résumé ends Scowtt in Aug 2025 and the Series A was Dec 2025, so the site says "before its $12M
  Series A". Ask Matias before changing it.
- No headshot yet; About is typographic until he sends one.
