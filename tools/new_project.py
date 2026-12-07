#!/usr/bin/env python3
"""
Add a project to the portfolio without missing a piece.

  python3 tools/new_project.py greenopia --name "Greenopia" --repo Indo1919/Greenopia --accent "#3ECF8E"

Options:
  --anchor greenopia     id of its homepage panel (default: the slug)
  --kind "Brand · 2026"  short category shown in the list (default: TODO)
  --branch main          repo branch (default: main)
  --include index.html   files to mirror (repeatable; default: index.html)
  --no-fetch             don't sync or screenshot yet (e.g. offline)
  --registry-only        steps 1 and 2 only; index.html is left alone (the homepage since 2026-12-04)

What it does:
  1. adds the project to assets/data/projects.json (sync, screenshots, the case-study bar and tools/check.py read it)
  2. mirrors the repo into work/<slug>/ and takes its screenshot
  3. adds its blocks to index.html, with TODO placeholders for every line of copy. This step only knows the
     homepage before 2026-12-04 (the markers <!-- stage-images:end -->, <!-- stage-list:end -->,
     <!-- projects:end -->). The current homepage has none of them, so without --registry-only the script stops
     before changing anything and says what to add by hand (CLAUDE.md, "Add a project").

tools/check.py fails while any TODO is left, while a project in projects.json has no shelf card, product screens or
case-study link on the homepage, and on counts like "Five products", so a new project can't go live half-written.
Write the copy from the project's own page, résumé or notes. Never invent facts.
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = ROOT / "assets/data/projects.json"
INDEX = ROOT / "index.html"


def mix(hex_color, other, t):
    a = [int(hex_color.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    b = [int(other.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    return "#" + "".join(f"{round(x + (y - x) * t):02X}" for x, y in zip(a, b))


def insert_before(html, marker, block):
    if marker not in html:
        sys.exit(f"index.html is missing the marker {marker}. Put it back where CLAUDE.md says, then run again.")
    return html.replace(marker, block + marker, 1)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("slug")
    ap.add_argument("--name", required=True)
    ap.add_argument("--repo", required=True, help="Owner/Repo on GitHub")
    ap.add_argument("--accent", default="#8F86FF")
    ap.add_argument("--anchor")
    ap.add_argument("--kind", default="TODO category")
    ap.add_argument("--branch", default="main")
    ap.add_argument("--include", action="append")
    ap.add_argument("--no-fetch", action="store_true")
    ap.add_argument("--registry-only", action="store_true")
    a = ap.parse_args()

    slug, name, anchor = a.slug.strip().lower(), a.name.strip(), (a.anchor or a.slug).strip().lower()
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", slug):
        sys.exit("The slug can use lowercase letters, numbers and hyphens only.")
    if not re.fullmatch(r"#[0-9A-Fa-f]{6}", a.accent):
        sys.exit("--accent must look like #3ECF8E")
    reg = json.loads(REGISTRY.read_text())
    if any(p["slug"] == slug or p["anchor"] == anchor for p in reg["projects"]):
        sys.exit(f"{slug} (or #{anchor}) is already in projects.json.")
    html = INDEX.read_text(encoding="utf-8")
    if f'id="{anchor}"' in html:
        sys.exit(f'index.html already has id="{anchor}". Pick another --anchor.')
    markers = ("<!-- stage-images:end -->", "<!-- stage-list:end -->", "<!-- projects:end -->")
    if not a.registry_only and not all(m in html for m in markers):
        sys.exit(f"""Nothing was changed.

index.html is the homepage built on 2026-12-04, which this script can't write into: each product there is a
hand-built screen with its own device and layout. Run it again with --registry-only to add {name} to
assets/data/projects.json, mirror the repo and take its screenshot, then add these to index.html by hand
(CLAUDE.md, "Add a project"):
  - a card on the Selected work shelf:    <li><a class="pc" href="#{anchor}"> … in #work's <ol class="shelf">
  - its screens:                          <article class="proj" id="{anchor}"> … with "View case study" href="work/{slug}/"
  - a progress mark:                      <a href="#{anchor}" aria-label="…"> in <nav class="prog">
  - a row in How it works (#how)          and, if it should be a stop, a step in mi's tour (<template id="tour-steps">)
  - counts like "Five products"           (tools/check.py lists them)
Then python3 tools/check.py must pass before publishing.""")

    # 1. registry
    hero = f"{slug}-hero.jpg"
    reg["projects"].append({
        "slug": slug, "name": name, "anchor": anchor, "accent": a.accent.upper(),
        "repo": a.repo, "branch": a.branch,
        "include": a.include or ["index.html"], "inject": ["index.html"],
        "shots": [{"page": "index.html", "out": hero}],
    })
    REGISTRY.write_text(json.dumps(reg, indent=2, ensure_ascii=False) + "\n")
    print(f"✓ added {name} to assets/data/projects.json")

    # 2. mirror + screenshot
    if not a.no_fetch:
        r = subprocess.run([sys.executable, str(ROOT / "tools/sync.py"), slug])
        if r.returncode == 0:
            subprocess.run([sys.executable, str(ROOT / "tools/screenshots.py"), slug])

    if a.registry_only:
        print(f"""
Next (index.html wasn't changed):
  1. Add {name}'s shelf card, product screens (id="{anchor}", "View case study" → work/{slug}/), progress mark and
     How it works row to index.html (CLAUDE.md, "Add a project"). Copy from the project's own page; never invent facts.
  2. python3 tools/check.py   → lists what's still missing; must pass before publishing""")
        return

    # 3. homepage blocks (the homepage before 2026-12-04)
    n = len(reg["projects"])
    accent, ink, tint = a.accent.upper(), mix(a.accent, "#FFFFFF", .45), mix(a.accent, "#000000", .88)
    html = insert_before(html, "<!-- stage-images:end -->",
        f'<img src="assets/img/{hero}" alt="TODO describe the {name} screenshot" width="2000" height="1250" loading="lazy" decoding="async">\n            ')
    html = insert_before(html, "<!-- stage-list:end -->", f'''<li><a class="stage-item" href="#{anchor}" style="--c:{accent}" data-path="work/{slug}/" data-preview="work/{slug}/" data-preview-device="" data-kicker="TODO kicker · year">
            <span class="si-num">{n:02d}</span>
            <span class="si-thumb" aria-hidden="true"><img src="assets/img/{hero}" alt="" width="2000" height="1250" loading="lazy" decoding="async"></span>
            <span class="si-body"><span class="si-name">{name}</span><span class="si-kind">{a.kind}</span><span class="si-line">TODO one-line tagline</span></span>
            <svg class="si-go ic" aria-hidden="true"><use href="#i-arrow"/></svg>
            <span class="si-bar" aria-hidden="true"></span>
          </a></li>
          ''')
    html = insert_before(html, "<!-- projects:end -->", f'''<!-- {n:02d} {name} -->
  <article class="project scene" id="{anchor}" style="--accent:{accent};--accent-ink:{ink};--tint:{tint}">
    <div class="project-card" data-href="work/{slug}/">
      <div class="project-glow" aria-hidden="true"></div>
      <div class="scene-grid">
        <div class="scene-visual">
          <div class="project-media">
            <div class="window">
              <div class="window-bar"><span class="lights" aria-hidden="true"><i></i><i></i><i></i></span><span class="window-url"><span>{name}</span></span></div>
              <img src="assets/img/{hero}" alt="TODO describe the {name} screenshot" width="2000" height="1250" loading="lazy" decoding="async">
            </div>
          </div>
        </div>
        <div class="scene-copy">
          <div class="project-titles">
            <p class="project-kicker"><span class="num">{n:02d}</span>TODO kicker · year</p>
            <h3 class="project-title">{name}</h3>
            <p class="project-tagline">TODO tagline</p>
            <p class="scene-meta"><span>TODO your role</span><span>TODO the result, in a few words</span></p>
          </div>
          <div class="scene-segs reveal">
            <div class="seg-tabs" role="tablist" aria-label="{name}, step by step">
              <button type="button" role="tab" class="seg-tab is-on" id="{anchor}-seg-problem" aria-controls="{anchor}-seg-problem-p" aria-selected="true">Problem</button>
              <button type="button" role="tab" class="seg-tab" id="{anchor}-seg-research" aria-controls="{anchor}-seg-research-p" aria-selected="false" tabindex="-1">Research</button>
              <button type="button" role="tab" class="seg-tab" id="{anchor}-seg-people" aria-controls="{anchor}-seg-people-p" aria-selected="false" tabindex="-1">People</button>
              <button type="button" role="tab" class="seg-tab" id="{anchor}-seg-market" aria-controls="{anchor}-seg-market-p" aria-selected="false" tabindex="-1">Market</button>
              <button type="button" role="tab" class="seg-tab" id="{anchor}-seg-options" aria-controls="{anchor}-seg-options-p" aria-selected="false" tabindex="-1">Options</button>
              <button type="button" role="tab" class="seg-tab" id="{anchor}-seg-learned" aria-controls="{anchor}-seg-learned-p" aria-selected="false" tabindex="-1">Learned</button>
            </div>
            <div class="seg-panels" data-no-card>
              <div class="seg-panel is-on" id="{anchor}-seg-problem-p" role="tabpanel" aria-labelledby="{anchor}-seg-problem">
                <p class="seg-lead">TODO the problem, framed as what the system gets wrong, with <mark>the phrase to read first</mark></p>
                <p class="seg-note"><b>Why</b>TODO why you took it on</p>
              </div>
              <div class="seg-panel" id="{anchor}-seg-research-p" role="tabpanel" aria-labelledby="{anchor}-seg-research">
                <div class="pv-stats"><p class="pv-stat"><b>TODO</b><span>TODO what the number counts</span></p></div>
                <p class="pv-find"><b>What I found</b>TODO the one finding</p>
              </div>
              <div class="seg-panel" id="{anchor}-seg-people-p" role="tabpanel" aria-labelledby="{anchor}-seg-people">
                <p class="pv-h">TODO who it is for</p>
                <p class="pv-cap">TODO what they need, one sentence</p>
              </div>
              <div class="seg-panel" id="{anchor}-seg-market-p" role="tabpanel" aria-labelledby="{anchor}-seg-market">
                <ul class="pv-rows">
                  <li><b>TODO what exists<small>TODO examples</small></b><span>TODO the gap it leaves</span></li>
                  <li class="is-this"><b>{name}</b><span>TODO how this one answers it</span></li>
                </ul>
              </div>
              <div class="seg-panel" id="{anchor}-seg-options-p" role="tabpanel" aria-labelledby="{anchor}-seg-options">
                <p class="pv-cap">TODO the options you explored, and which one won (a visual: see the other scenes' pv-* pieces)</p>
              </div>
              <div class="seg-panel" id="{anchor}-seg-learned-p" role="tabpanel" aria-labelledby="{anchor}-seg-learned">
                <p class="seg-lead">TODO what you learned</p>
                <p class="seg-note"><b>Where I struggled</b>TODO</p>
                <p class="seg-note"><b>What I’d do differently</b>TODO</p>
              </div>
            </div>
          </div>
          <div class="project-cta">
            <a class="btn btn-light magnetic" href="work/{slug}/">View case study <svg class="ic" aria-hidden="true"><use href="#i-arrow"/></svg></a>
            <button class="btn btn-glass magnetic" type="button" data-live="work/{slug}/" data-live-title="{name}">Try it live</button>
          </div>
        </div>
      </div>
    </div>
  </article>

  ''')
    INDEX.write_text(html, encoding="utf-8")
    print(f"✓ added {name}'s preview image, list row and case-study panel to index.html")
    print(f"""
Next:
  1. Replace every TODO in index.html (search "TODO") with copy from the project's own page.
  2. Update counts like "Four projects" (tools/check.py lists them) and the share image in tools/og.html.
  3. python3 tools/check.py   → must pass before publishing
  4. python3 tools/review.py  → look at the new panel at every width""")


if __name__ == "__main__":
    main()
