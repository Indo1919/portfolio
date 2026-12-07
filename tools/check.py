#!/usr/bin/env python3
"""
Site check: catches what would break the portfolio before it goes live.

  python3 tools/check.py            everything (the script test needs Chrome; skipped if it isn't installed)
  python3 tools/check.py --static   skip the browser test

  links      every local link, image, video and data-* path in the site's pages, every url() in home.css and
             mi.css, and every page mi.js links to in answers (LABELS), points at a real file
  site       the canonical link, og:url, og:image and JSON-LD url use the "site" address in projects.json
             (share previews need a full address), and the files they name exist
  anchors    every #link (on the page, or into another of the site's pages) has a matching id; no duplicate ids;
             the case-study bar (return.js) only links to ids the homepage has (case studies' own links: a warning)
  icons      every <use href="#..."> has its <symbol>
  registry   assets/data/projects.json is valid; each project has its card on the Selected work shelf (href="#anchor"),
             its product screens (<article class="proj" id="anchor">), its "View case study" link (href="work/slug/",
             or the registry's "page"), its case study and images, in the same order on the homepage as in the registry
  counts     words like "Four projects" match how many projects there are
  todo       no TODO placeholders left
  analytics  every page, and the case-study bar (return.js), loads assets/js/analytics.js
  process    "Process" (#how, the table of what changed each project's course): every project in the registry
             has a row, every row has at least one entry, and each entry's phone label (data-c) matches its column
  versions   every page loads site.css / site.js / home.css / home.js / mi.css / mi.js with the same ?v=
  css        braces balance in site.css, home.css and mi.css
  scripts    (Chrome) every homepage feature (home.js and mi.js) starts without errors, mi's tour finds every stop
             and, at five window sizes, a click on its card's Back and Next/Done lands on that button
             (tools/tour-hit.html); every case study shows the portfolio bar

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


def check_css_urls():
    """Images the homepage's stylesheets load (the iPhone frame) must exist too."""
    for rel in ("assets/css/home.css", "assets/css/mi.css"):
        f = ROOT / rel
        if not f.exists():
            continue  # a page that links a missing stylesheet fails under [links]
        css = f.read_text(encoding="utf-8")
        for m in re.finditer(r"url\(\s*['\"]?([^'\")]+?)['\"]?\s*\)", css):
            ref = m.group(1).strip()
            if ref.startswith(SKIP_PREFIX) or ref.startswith("#"):
                continue
            target = (f.parent / unquote(ref.split("#")[0].split("?")[0])).resolve()
            if not target.exists():
                line = css[:m.start()].count("\n") + 1
                fail("links", f"{rel}:{line} url({ref}) points at a file that doesn't exist")


def check_mi_paths(projects):
    """mi turns the pages in mi.js's LABELS (case studies, the resume) into links in its answers: they must exist, and
    every project's case study should be one of them."""
    f = ROOT / "assets/js/mi.js"
    if not f.exists():
        return
    js = f.read_text(encoding="utf-8")
    m = re.search(r"const LABELS = \{(.*?)\};", js, re.S)
    if not m:
        warn("links", "assets/js/mi.js has no LABELS, so mi can't link pages in its answers")
        return
    paths = re.findall(r'"((?:work|assets)/[^"\s]+)"\s*:', m.group(1))
    for path in paths:
        target = ROOT / path
        if path.endswith("/"):
            target = target / "index.html"
        if not target.exists():
            fail("links", f"assets/js/mi.js links answers to {path}, which doesn't exist")
    for p in projects:
        home = f"work/{p['slug']}/{p.get('page', '')}"
        if home not in paths:
            warn("links", f"{p['name']}: mi.js doesn't link {home} in answers (LABELS and PAGE in assets/js/mi.js)")


def check_home_anchors(projects):
    """Links back to the homepage from the case studies must land on something: the case-study bar's links (return.js,
    on every case study) fail when their #id is missing; links inside a mirrored case study only warn (fix them in the
    project's repo)."""
    index_ids = {i for i, _ in parse(ROOT / "index.html").ids}
    js = (ROOT / "assets/js/return.js").read_text(encoding="utf-8")
    for m in re.finditer(r"\$\{base\.href\}#([\w-]+)", js):
        if m.group(1) not in index_ids:
            line = js[:m.start()].count("\n") + 1
            fail("anchors", f"assets/js/return.js:{line} links to the homepage's #{m.group(1)}, which index.html doesn't have")
    home = re.escape(SITE.rstrip("/")) + "/?" if SITE else None
    for p in projects:
        for page in p.get("inject", []):
            f = ROOT / "work" / p["slug"] / page
            if not f.exists():
                continue  # [registry] reports it
            text = f.read_text(encoding="utf-8", errors="replace")
            pats = [r'href="(?:\.\./\.\./|/)(?:index\.html)?#([\w-]+)"'] + ([rf'href="{home}(?:index\.html)?#([\w-]+)"'] if home else [])
            for pat in pats:
                for m in re.finditer(pat, text):
                    if m.group(1) not in index_ids:
                        line = text[:m.start()].count("\n") + 1
                        warn("anchors", f"work/{p['slug']}/{page}:{line} links to the homepage's #{m.group(1)}, which index.html "
                                        "doesn't have (fix it in the project's repo, then sync)")


def check_registry():
    reg_path = ROOT / "assets/data/projects.json"
    try:
        reg = json.loads(reg_path.read_text())
    except Exception as e:  # noqa: BLE001
        fail("registry", f"assets/data/projects.json isn't valid JSON: {e}")
        return []
    projects = reg.get("projects", [])
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    m = re.search(r'<ol class="shelf">(.*?)</ol>', index, re.S)
    shelf = m.group(1) if m else ""
    m2 = re.search(r'<nav class="prog"[^>]*>(.*?)</nav>', index, re.S)
    prog = m2.group(1) if m2 else ""
    if not m:
        fail("registry", "index.html has no Selected work shelf (<ol class=\"shelf\"> in #work)")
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
        if not re.search(rf'<article class="proj"[^>]*\bid="{re.escape(p["anchor"])}"', index):
            fail("registry", f"{p['name']}: no product screens <article class=\"proj\" id=\"{p['anchor']}\"> in index.html")
        home = f"work/{s}/{p.get('page', '')}"  # "page": the case study when the folder opens on the app (Halo)
        if f'href="{home}"' not in index:
            fail("registry", f"{p['name']}: no \"View case study\" link to {home} in index.html")
        if not re.search(rf'<a class="pc" href="#{re.escape(p["anchor"])}"', shelf):
            fail("registry", f"{p['name']}: no card on the Selected work shelf (<a class=\"pc\" href=\"#{p['anchor']}\">)")
        if prog and f'href="#{p["anchor"]}"' not in prog:
            warn("registry", f"{p['name']}: no progress mark under the nav (<a href=\"#{p['anchor']}\"> in <nav class=\"prog\">)")
        page = ROOT / "work" / s / p["inject"][0]
        if not page.exists():
            fail("registry", f"{p['name']}: work/{s}/{p['inject'][0]} is missing. Run python3 tools/sync.py {s}")
        for shot in p.get("shots", []):
            if not (ROOT / "assets/img" / shot["out"]).exists():
                fail("registry", f"{p['name']}: assets/img/{shot['out']} is missing. Run python3 tools/screenshots.py {s}")
    # order on the homepage follows the registry: the shelf cards and the product screens
    anchors = {p["anchor"]: p["slug"] for p in projects}
    on_shelf = [anchors.get(a) for a in re.findall(r'<a class="pc" href="#([^"]+)"', shelf)]
    panels = re.findall(r'<article class="proj"[^>]*\bid="([^"]+)"', index)
    order = [p["slug"] for p in projects]
    if [s for s in on_shelf if s] != [s for s in order if s in on_shelf]:
        warn("registry", "the Selected work shelf isn't in the same order as projects.json")
    if [anchors.get(a) for a in panels if a in anchors] != [s for s in order if any(anchors.get(a) == s for a in panels)]:
        warn("registry", "the product screens aren't in the same order as projects.json")
    for a in panels:
        if a not in anchors:
            fail("registry", f"#{a} is a product on the homepage but no project in projects.json has that anchor")
    for s in sorted(set(re.findall(r'href="work/([^/"]+)/', index)) - slugs):
        fail("registry", f"work/{s}/ is on the homepage but not in projects.json")
    if len(panels) != len(projects):
        fail("registry", f"{len(panels)} products on the homepage but {len(projects)} projects in projects.json")
    return projects


def check_process(projects):
    """#how: one row per project (plus other work, like Greenopia), one column per kind of evidence. On phones each entry
    shows its column's name from data-c, so the two must match."""
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    m = re.search(r'<section[^>]*\bid="how"[^>]*>.*?</section>', index, re.S)
    t = m and re.search(r'<table class="mx[^"]*">(.*?)</table>', m.group(0), re.S)
    if not t:
        warn("process", "index.html has no How it works table (<table class=\"mx\"> in #how)")
        return
    table = t.group(1)
    head = re.search(r'<thead>(.*?)</thead>', table, re.S)
    cols = [html.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r'<th scope="col">(.*?)</th>', head.group(1) if head else "", re.S)]
    if len(cols) < 2:
        fail("process", f"How it works (#how) needs at least two columns, found {cols}")
        return
    rows = re.findall(r'<tr><th scope="row">(.*?)</th>(.*?)</tr>', table, re.S)
    names = [html.unescape(re.sub(r"<[^>]+>", "", n)).strip() for n, _ in rows]
    for p in projects:
        if p["name"] not in names:
            fail("process", f"How it works (#how) has no row for {p['name']}")
    for name, (_, cells) in zip(names, rows):
        tds = re.findall(r'<td(?: data-c="([^"]*)")?>(.*?)</td>', cells, re.S)
        if len(tds) != len(cols):
            fail("process", f"How it works (#how): the {name} row has {len(tds)} cells for {len(cols)} columns")
            continue
        filled = [(html.unescape(dc or ""), col) for (dc, body), col in zip(tds, cols) if body.strip()]
        if not filled:
            fail("process", f"How it works (#how): the {name} row is empty")
        for dc, col in filled:
            if dc != col:
                fail("process", f"How it works (#how): the {name} entry under \"{col}\" is labelled \"{dc}\" on phones (data-c)")


def check_text(projects):
    n = len(projects)
    files = ["index.html", "tools/og.html"]
    for rel in files:
        text = (ROOT / rel).read_text(encoding="utf-8")
        for m in re.finditer(r"\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+(projects|case studies|working products|products)\b", text, re.I):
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
        for m in re.finditer(r"\b((?:site|home|mi)\.(?:css|js))\?v=([\w.-]+)", (ROOT / rel).read_text(encoding="utf-8")):
            versions.setdefault(m.group(1), set()).add(m.group(2))
    for kind, vs in versions.items():
        if len(vs) > 1:
            warn("versions", f"pages load {kind} with different ?v= ({', '.join(sorted(vs))})")
    for name in ("site.css", "home.css", "mi.css"):
        f = ROOT / "assets/css" / name
        if not f.exists():
            continue  # a page that links a missing stylesheet fails under [links]
        css = f.read_text()
        if css.count("{") != css.count("}"):
            fail("css", f"{name} has {css.count('{')} '{{' but {css.count('}')} '}}'")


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
    hits = None
    try:
        jobs = [("?capture", 6000)] + [(f"work/{p['slug']}/{p['inject'][0]}", 4000) for p in projects]
        with ThreadPoolExecutor(max_workers=5) as pool:
            doms = list(pool.map(lambda j: dump(*j), jobs))
        # On a busy machine (GitHub's runners) Chrome sometimes returns nothing at all. That says nothing
        # about the site, so give each empty page one more, slower try on its own before judging it.
        for i, dom in enumerate(doms):
            if "<html" not in dom:
                doms[i] = dump(*jobs[i], timeout=40)
        # Virtual time doesn't wait for the local server: with five Chromes at once, a page's deferred scripts can
        # still be loading when its time runs out, so its DOM comes back before they ran (no data-portfolio on the
        # homepage, no bar on a case study). Load such a page once more on its own, with more time, before judging it;
        # a page whose scripts really fail still fails then. A homepage that reports errors gets that retry too (a
        # deferred mi.js that didn't arrive in time reads as "mi (mi.js didn't run)").
        for i, dom in enumerate(doms):
            done = 'data-portfolio="ok"' in (re.search(r"<html[^>]*>", dom) or [""])[0] if i == 0 else "data-portfolio-bar" in dom
            if "<html" in dom and not done:
                doms[i] = dump(jobs[i][0], jobs[i][1] * 2, timeout=40) or dom
        # mi's tour, walked with the page's own hit test (tools/tour-hit.html): nothing invisible may sit on the card's
        # buttons, since a real click would go to it (mi's launcher once caught Done)
        hits = re.search(r'<pre id="out">(.*?)</pre>', dump("tools/tour-hit.html", 60000, timeout=90), re.S)
        if not (hits and hits.group(1).strip()):
            hits = re.search(r'<pre id="out">(.*?)</pre>', dump("tools/tour-hit.html", 120000, timeout=150), re.S)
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
        fail("scripts", "home.js didn't finish on the homepage (a syntax error, or it didn't load)")
    gone = re.search(r'data-tour-missing="([^"]*)"', tag)
    if gone:
        fail("scripts", f"mi's tour points at something no longer on the page: {html.unescape(gone.group(1))} "
                        "(fix data-target in the tour steps at the end of index.html)")
    try:
        tour = json.loads(html.unescape(hits.group(1))) if hits and hits.group(1).strip() else None
    except ValueError:
        tour = None
    if not (ROOT / "tools/tour-hit.html").exists():
        fail("scripts", "tools/tour-hit.html is missing, so mi's tour click test can't run (restore it from git)")
    elif not tour:
        warn("scripts", "the tour click test (tools/tour-hit.html) returned nothing; re-run the check")
    else:
        for size, walked in tour.get("sizes", {}).items():
            if not walked:
                warn("scripts", f"the tour click test couldn't start mi's tour at {size}")
        seen = set()
        for m in tour.get("misses", []):
            if (m["size"], m["stop"], m["button"]) in seen:
                continue  # the centre and 85% across: say it once
            seen.add((m["size"], m["stop"], m["button"]))
            fail("scripts", f"mi's tour at {m['size']}, stop {m['stop']} (\"{m['title']}\"): a click on {m['button']} lands on "
                            f"{m['hit']} instead (something sits on top of the card's button)")
    for p, dom in zip(projects, doms[1:]):
        if "data-portfolio-bar" not in dom:
            fail("scripts", f"{p['name']}: the portfolio bar didn't appear on work/{p['slug']}/{p['inject'][0]}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--static", action="store_true", help="skip the browser test")
    args = ap.parse_args()
    check_pages()
    check_css_urls()
    projects = check_registry()
    check_home_anchors(projects)
    check_mi_paths(projects)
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
