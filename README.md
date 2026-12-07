# Matias Indacochea · Portfolio

UI/UX and product design portfolio. Five products, each one you can open and use, each with its case study: **Offerboard**, **Halo**, **Arriba Perú**, **AI Native iOS** and **Scowtt**. Light, one idea per screen, with mi, an AI chat that answers questions about the work and gives a short tour.

Plain HTML, CSS and JavaScript. No build step, no dependencies beyond Python 3 and git for the tools.

## How the case studies stay in sync

Each project lives in its own repo on GitHub. `work/<slug>/` is a mirror of that repo, kept identical by `tools/sync.py`:

- It copies the project's files, adds the portfolio bar (back to portfolio, previous/next, all projects) and points links to the old myportfolio.com site back here.
- `work/sync.json` records which commit each copy came from, a fingerprint of every file, and which version the homepage summary was last checked against.
- `python3 tools/sync.py --check` reports anything behind GitHub, edited by hand, or changed since the homepage was reviewed.
- On GitHub, `.github/workflows/sync-and-publish.yml` runs the sync every 30 minutes and republishes when a project changed.

So: change a project in its own repo, and the portfolio follows.

## Structure

```
index.html                 The portfolio
brand/                     Identity guidelines for the mi mark
work/<slug>/               Mirrored case studies (don't edit by hand) + work/sync.json
assets/css/home.css        The homepage's look
assets/js/home.js          The homepage's features: menu, live prototypes (Try it), progress marks, fade-ups
assets/css/mi.css          mi, the AI chat in the corner, and its tour
assets/js/mi.js
assets/css/site.css        The previous homepage's stylesheet, still used by brand/
assets/js/return.js        The bar on each case-study page
assets/js/analytics.js     Google Analytics (skips local previews and iframes)
assets/data/projects.json  The project registry (order, repos, files, screenshot recipes, live-prototype hooks)
assets/data/persona.txt    What mi knows and how it answers
assets/img/home/           Homepage images
assets/img/                The share image, the App Store badge, older project screenshots
assets/logo/               Mark, icons, favicons, lockups
assets/docs/               Résumé PDF
tools/                     check.py, sync.py, new_project.py, screenshots.py, review.py, logo.py
CLAUDE.md                  How to work on this site (read by Claude at the start of every session)
```

## Commands

```bash
python3 -m http.server 4321        # preview at http://localhost:4321
python3 tools/check.py             # site check: links, images, registry, counts, TODOs, script test (run before every push)
python3 tools/sync.py              # pull project changes from GitHub
python3 tools/sync.py --check      # what's out of date?
python3 tools/new_project.py ... --registry-only   # add a project (registry, mirror, screenshot); homepage parts by hand
python3 tools/screenshots.py       # re-render the registry's project stills (homepage images in assets/img/home/ are hand-made)
python3 tools/review.py            # full-page layout screenshots at five widths
python3 tools/logo.py              # regenerate the logo SVGs
```

GitHub runs the sync and the site check before every publish. If the check fails, nothing is published
and the last good version stays live.

## Publishing

Live at **https://matiasindacochea.com/**, published from this repo (`Indo1919/portfolio`) by GitHub Pages:
Settings → Pages → Source: **GitHub Actions**, Custom domain: `matiasindacochea.com`, Enforce HTTPS.

Only this repo uses the domain. The account's other GitHub Pages sites, including the original project sites
(`indo1919.github.io/Halo/` and so on), stay on indo1919.github.io. The site's address is `"site"` in
`assets/data/projects.json`; `tools/check.py` makes sure the page tags match it.

---

AI Native iOS is an independent design concept and isn't affiliated with or endorsed by Apple. Names and data inside the prototypes are fictional.

`assets/img/home/pixel10-obsidian.png` is the Google Pixel 10 device art from Android Studio (android.googlesource.com/platform/tools/adt/idea, `artwork/resources/device-art-resources/pixel_10`), licensed under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0); changed here: desaturated and darkened, and resized.
