#!/usr/bin/env python3
"""
Site check: catches what would break the portfolio before it goes live.

  python3 tools/check.py            everything (the script test needs Chrome; skipped if it isn't installed)
  python3 tools/check.py --static   skip the browser test

  links      every local link, image, video and data-* path in the site's pages points at a real file
  site       the canonical link, og:url, og:image and JSON-LD url use the "site" address in projects.json
             (share previews need a full address), and the files they name exist
  anchors    every #link (on the page, or into another of the site's pages) has a matching id; no duplicate ids
  icons      every <use href="#..."> has its <symbol>
  registry   assets/data/projects.json is valid; each project has its list row, panel, case study and images,
             in the same order on the homepage as in the registry
  counts     words like "Four projects" match how many projects there are
  todo       no TODO placeholders left (tools/new_project.py leaves them on purpose)
  analytics  every page, and the case-study bar (return.js), loads assets/js/analytics.js
  process    "How I work" (#how-i-work): six moves, each with its card; every route's tab, project and steps
             are valid, no move follows itself, and every route loops back at least once (the note under it
             says so)
  versions   every page loads site.css / site.js with the same ?v=
  css        braces balance in site.css
  scripts    (Chrome) every homepage feature starts without errors; every case study shows the portfolio bar

Exit 1 if anything fails, so CI won't publish a broken site. Warnings don't fail.
"""

import argparse
import json
import html
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chrome import CHROME, ROOT, chrome, serve  # noqa: E402

PAGES = ["index.html", "brand/index.html", "404.html"]
REF_ATTRS = {"href", "src", "poster", "data-src", "data-live", "data-path", "data-preview", "data-href",
             "data-film", "data-poster"}
SKIP_PREFIX = ("http:", "https:", "mailto:", "tel:", "data:", "javascript:", "//", "about:")
WORDS = {1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten"}

errors, warnings = [], []


def site_address():
    try:
        return json.loads((ROOT / "assets/data/projects.json").read_text()).get("site", "")
    except Exception:  # noqa: BLE001  (check_registry reports a broken file)
        return ""


SITE = site_address()


def fail(area, msg):
    errors.append(f"[{area}] {msg}")


def warn(area, msg):
    warnings.append(f"[{area}] {msg}")


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs, self.ids, self.uses, self.symbols = [], [], [], set()
        self.site_refs = []  # canonical link, og:url, og:image: must be full addresses on SITE

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        line = self.getpos()[0]
        if "id" in a:
            self.ids.append((a["id"], line))
            if tag == "symbol":
                self.symbols.add(a["id"])
        for k, v in a.items():
            if v is None:
                continue
            if tag == "use" and k in ("href", "xlink:href"):
                self.uses.append((v, line))
            elif k in REF_ATTRS:
                self.refs.append((k, v.strip(), line))
            elif k in ("srcset", "imagesrcset"):  # every size of a responsive image must exist
                self.refs += [(k, c.split()[0], line) for c in v.split(",") if c.strip()]
        if tag == "meta" and a.get("property") in ("og:image", "og:url") and a.get("content"):
            self.refs.append(("content", a["content"], line))
            self.site_refs.append((a["property"], a["content"], line))
        if tag == "link" and a.get("rel") == "canonical" and a.get("href"):
            self.site_refs.append(("canonical", a["href"], line))

    handle_startendtag = handle_starttag


_parsed = {}


def parse(path):
    if path not in _parsed:
        p = Page()
        p.feed(path.read_text(encoding="utf-8"))
        _parsed[path] = p
    return _parsed[path]


def resolve(page, ref):
    """Turn a reference on a page into (file path, fragment), or None for external links."""
    if not ref or ref.startswith(SKIP_PREFIX):
        return None
    path, _, frag = ref.partition("#")
    path = path.split("?")[0]
    if not path:
        return page, frag
    base = ROOT if path.startswith("/") else page.parent
    target = (base / unquote(path.lstrip("/"))).resolve()
    if target.is_dir() or ref.split("#")[0].split("?")[0].endswith("/"):
        target = target / "index.html"
    return target, frag


# ---------------------------------------------------------------- static checks

def check_pages():
    for rel in PAGES:
        page = ROOT / rel
        if not page.exists():
            fail("links", f"{rel} is missing")
            continue
        doc = parse(page)
        seen = {}
        for i, line in doc.ids:
            if i in seen:
                fail("anchors", f"{rel}:{line} duplicate id \"{i}\" (also line {seen[i]})")
            seen.setdefault(i, line)
        for href, line in doc.uses:
            if href.startswith("#") and href[1:] not in doc.symbols:
                fail("icons", f"{rel}:{line} <use href=\"{href}\"> has no matching <symbol>")
        for what, ref, line in doc.site_refs:
            if not SITE:
                fail("site", "projects.json has no \"site\" address (e.g. \"https://matiasindacochea.com/\")")
                break
            if not ref.startswith(SITE):
                fail("site", f"{rel}:{line} {what} is \"{ref}\" but the site is {SITE} (\"site\" in projects.json)")
        if rel == "index.html":
            if not any(w == "canonical" for w, _, _ in doc.site_refs):
                fail("site", "index.html has no <link rel=\"canonical\">")
            for m in re.finditer(r'"url":\s*"([^"]*)"', page.read_text(encoding="utf-8")):
                if SITE and not m.group(1).startswith(SITE):
                    fail("site", f"index.html JSON-LD url is \"{m.group(1)}\" but the site is {SITE}")
        for attr, ref, line in doc.refs:
            if SITE and ref.startswith(SITE):
                ref = "/" + ref[len(SITE):]  # a full address on this site: check the file it names
            r = resolve(page, ref)
            if not r:
                continue
            target, frag = r
            if not target.exists():
                fail("links", f"{rel}:{line} {attr}=\"{ref}\" points at a file that doesn't exist")
                continue
            if frag and target.suffix == ".html" and not frag.startswith(("/", "!")):
                ids = {i for i, _ in parse(target).ids}
                if frag not in ids:
                    mirrored = "work" in target.relative_to(ROOT).parts
                    (warn if mirrored else fail)("anchors", f"{rel}:{line} {attr}=\"{ref}\": no id=\"{frag}\" in {target.relative_to(ROOT)}")


def check_registry():
    reg_path = ROOT / "assets/data/projects.json"
    try:
        reg = json.loads(reg_path.read_text())
    except Exception as e:  # noqa: BLE001
        fail("registry", f"assets/data/projects.json isn't valid JSON: {e}")
        return []
    projects = reg.get("projects", [])
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    need = ("slug", "name", "anchor", "accent", "repo", "include", "inject")
    slugs = set()
    for p in projects:
        missing = [k for k in need if not p.get(k)]
        if missing:
            fail("registry", f"{p.get('slug', '?')}: missing {', '.join(missing)} in projects.json")
            continue
        s = p["slug"]
        if s in slugs:
            fail("registry", f"{s} is listed twice in projects.json")
        slugs.add(s)
        if f'id="{p["anchor"]}"' not in index:
            fail("registry", f"{p['name']}: no case-study panel with id=\"{p['anchor']}\" in index.html")
        home = f"work/{s}/{p.get('page', '')}"  # "page": the case study when the folder opens on the app (Halo)
        if f'data-path="{home}"' not in index:
            fail("registry", f"{p['name']}: no row in the at-a-glance list (data-path=\"{home}\")")
        if f'data-href="{home}"' not in index:
            warn("registry", f"{p['name']}: its panel isn't clickable as a whole (data-href=\"{home}\")")
        page = ROOT / "work" / s / p["inject"][0]
        if not page.exists():
            fail("registry", f"{p['name']}: work/{s}/{p['inject'][0]} is missing. Run python3 tools/sync.py {s}")
        for shot in p.get("shots", []):
            if not (ROOT / "assets/img" / shot["out"]).exists():
                fail("registry", f"{p['name']}: assets/img/{shot['out']} is missing. Run python3 tools/screenshots.py {s}")
    # order on the homepage follows the registry
    listed = re.findall(r'data-path="work/([^/"]+)/[^"]*"', index)
    if [s for s in listed if s in slugs] != [p["slug"] for p in projects if p["slug"] in listed]:
        warn("registry", "the at-a-glance list isn't in the same order as projects.json")
    for s in sorted(set(listed) - slugs):
        fail("registry", f"work/{s}/ is on the homepage but not in projects.json")
    panels = len(re.findall(r'<article class="project[ "]', index))
    if panels != len(projects):
        fail("registry", f"{panels} case-study panels on the homepage but {len(projects)} projects in projects.json")
    return projects


def check_process(projects):
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    m = re.search(r'<div class="[^"]*\bhiw\b[^"]*" id="how-i-work".*?<p class="hiw-note', index, re.S)
    if not m:
        warn("process", "index.html has no How I work block (#how-i-work)")
        return
    block = m.group(0)
    moves = re.findall(r'class="hiw-node" type="button" data-move="([a-z]+)"', block)
    cards = set(re.findall(r'<article data-move="([a-z]+)" data-ai="(?:true|false)">', block))
    if len(moves) != 6 or len(set(moves)) != 6:
        fail("process", f"How I work needs six different moves on the ring, found {moves}")
    for mv in set(moves) - cards:
        fail("process", f"How I work: the move \"{mv}\" has no card in .hiw-moves")
    slugs = {p["slug"] for p in projects}
    panels = re.findall(r'<section class="hiw-route" id="([^"]+)" role="tabpanel" aria-labelledby="([^"]+)" data-project="([^"]+)"([^>]*)>(.*?)</section>', block, re.S)
    tabs = dict(re.findall(r'role="tab" id="([^"]+)" aria-controls="([^"]+)"', block))
    if not panels:
        fail("process", "How I work has no routes")
    for pid, labelled, slug, attrs, body in panels:
        if tabs.get(labelled) != pid:
            fail("process", f"How I work: the tab for {pid} is missing or points elsewhere")
        if slug not in slugs and 'data-kind="approach"' not in attrs:
            fail("process", f"How I work: route {pid} names project \"{slug}\", which isn't in projects.json")
        steps = re.findall(r'<button type="button" class="hiw-step" data-move="([a-z]+)">(.*?)</button>', body, re.S)
        if len(steps) < 3:
            fail("process", f"How I work: route {pid} has fewer than three steps")
        for i, (mv, inner) in enumerate(steps, 1):
            if mv not in moves:
                fail("process", f"How I work: route {pid} step {i} uses unknown move \"{mv}\"")
            if 'class="hiw-step-label"' not in inner or 'class="hiw-step-text"' not in inner:
                fail("process", f"How I work: route {pid} step {i} needs a label and a sentence")
            if i > 1 and mv == steps[i - 2][0]:
                fail("process", f"How I work: route {pid} steps {i - 1} and {i} are both \"{mv}\" (a move can't follow itself)")
        if "hiw-step-turn" not in body:
            fail("process", f"How I work: route {pid} never loops back, but the note under the card says every project does")


def check_text(projects):
    n = len(projects)
    files = ["index.html", "tools/og.html"]
    for rel in files:
        text = (ROOT / rel).read_text(encoding="utf-8")
        for m in re.finditer(r"\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+(projects|case studies|working products)\b", text, re.I):
            num = [k for k, w in WORDS.items() if w == m.group(1).lower()][0]
            if num != n:
                line = text[:m.start()].count("\n") + 1
                fail("counts", f"{rel}:{line} says \"{m.group(0)}\" but there are {n} projects")
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    for i, line in enumerate(index.splitlines(), 1):
        if "TODO" in line:
            fail("todo", f"index.html:{i} still has a TODO placeholder")
    for rel in PAGES:
        if "assets/js/analytics.js" not in (ROOT / rel).read_text(encoding="utf-8"):
            fail("analytics", f"{rel} doesn't load assets/js/analytics.js, so Google Analytics misses it")
    if "assets/js/analytics.js" not in (ROOT / "assets/js/return.js").read_text(encoding="utf-8"):
        fail("analytics", "assets/js/return.js no longer loads analytics.js, so case studies aren't measured")
    versions = {}
    for rel in PAGES:
        for m in re.finditer(r"site\.(css|js)\?v=([\w.-]+)", (ROOT / rel).read_text(encoding="utf-8")):
            versions.setdefault(m.group(1), set()).add(m.group(2))
    for kind, vs in versions.items():
        if len(vs) > 1:
            warn("versions", f"pages load site.{kind} with different ?v= ({', '.join(sorted(vs))})")
    css = (ROOT / "assets/css/site.css").read_text()
    if css.count("{") != css.count("}"):
        fail("css", f"site.css has {css.count('{')} '{{' but {css.count('}')} '}}'")


# ---------------------------------------------------------------- browser check

def check_scripts(projects):
    if not CHROME:
        warn("scripts", "Chrome isn't installed, so the script test was skipped")
        return
    from concurrent.futures import ThreadPoolExecutor
    httpd, port = serve()

    def dump(path, budget, timeout=15):
        return chrome(["--window-size=1440,900", f"--virtual-time-budget={budget}", "--dump-dom",
                       f"http://127.0.0.1:{port}/{path}"], timeout=timeout) or ""
    try:
        jobs = [("?capture", 6000)] + [(f"work/{p['slug']}/{p['inject'][0]}", 4000) for p in projects]
        with ThreadPoolExecutor(max_workers=5) as pool:
            doms = list(pool.map(lambda j: dump(*j), jobs))
        # On a busy machine (GitHub's runners) Chrome sometimes returns nothing at all. That says nothing
        # about the site, so give each empty page one more, slower try on its own before judging it.
        for i, dom in enumerate(doms):
            if "<html" not in dom:
                doms[i] = dump(*jobs[i], timeout=40)
    finally:
        httpd.shutdown()
    if not any("<html" in d for d in doms):
        fail("scripts", "Chrome returned no page at all, twice (a problem with this machine's Chrome, not the site). "
                        "Re-run the check; if it keeps happening, see tools/chrome.py")
        return
    m = re.search(r"<html[^>]*>", doms[0])
    tag = m.group(0) if m else ""
    if 'data-portfolio="errors"' in tag:
        names = re.search(r'data-portfolio-errors="([^"]*)"', tag)
        fail("scripts", f"homepage features failed to start: {names.group(1) if names else '?'} (see the browser console)")
    elif 'data-portfolio="ok"' not in tag:
        fail("scripts", "site.js didn't finish on the homepage (a syntax error, or it didn't load)")
    gone = re.search(r'data-tour-missing="([^"]*)"', tag)
    if gone:
        fail("scripts", f"mi's tour points at something no longer on the page: {html.unescape(gone.group(1))} "
                        "(fix data-target in the tour steps at the end of index.html)")
    for p, dom in zip(projects, doms[1:]):
        if "data-portfolio-bar" not in dom:
            fail("scripts", f"{p['name']}: the portfolio bar didn't appear on work/{p['slug']}/{p['inject'][0]}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--static", action="store_true", help="skip the browser test")
    args = ap.parse_args()
    check_pages()
    projects = check_registry()
    check_text(projects)
    check_process(projects)
    if not args.static:
        check_scripts(projects)
    for w in warnings:
        print("!", w)
    for e in errors:
        print("✗", e)
    if errors:
        print(f"\n{len(errors)} problem(s). Fix them before publishing.")
        sys.exit(1)
    print(f"✓ Site check passed ({len(projects)} projects{', ' + str(len(warnings)) + ' warning(s)' if warnings else ''}).")


if __name__ == "__main__":
    main()
