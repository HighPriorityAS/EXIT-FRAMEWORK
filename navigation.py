"""Render the same accessible navigation into each public document, without a runtime fetch."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
GROUPS = {
    "Start here": [("framework", "Mission Plan"), ("chaos-audit", "Chaos Audit"),
                   ("minimum-viable-day", "Minimum Viable Day"), ("daily-mission", "Daily Mission")],
    "Keep going": [("control-room", "Control Room"), ("30-day-control-sprint", "30-Day Control Sprint"),
                   ("account", "Account + Sync"), ("applications", "Applications")],
    "Learn": [("mission-transition", "Mission Transition"), ("articles", "Field Notes"),
              ("philosophy", "Philosophy"), ("lexicon", "EXIT Language")],
    "About": [("about", "About EXIT"), ("faq", "FAQ"), ("founders", "Founder 100"), ("privacy", "Privacy")],
}
PRIMARY = ("framework", "control-room", "mission-transition", "articles", "about")
LABELS = dict(item for group in GROUPS.values() for item in group)
SKIP = {"decision-ledger.html", "mimir-hud.html", "qa-viewport.html"}


def render(path, doc):
    page = path.relative_to(ROOT).as_posix()
    prefix = "../" if "/" in page else "/" if page == "404.html" else ""

    def link(key, primary=False):
        label = "About" if primary and key == "about" else LABELS[key]
        extra = ' aria-current="page"' if page == key + ".html" else ""
        if key == "mission-transition":
            extra += ' hreflang="nb"'
            if not primary:
                label += ' <small lang="en" aria-label="Norwegian">NO</small>'
        return f'<a href="{prefix}{key}.html"{extra}>{label}</a>'

    columns = "\n".join(
        f'  <div class="directory-group"><strong>{name}</strong>'
        + "".join(link(key) for key, _ in items) + "</div>"
        for name, items in GROUPS.items()
    )
    main = "".join(link(key, True) for key in PRIMARY)
    header = f'''<header class="site-header site-mast" lang="en">
  <div class="shell header-row">
    <a class="brand" href="{prefix}index.html" aria-label="The Exit Mission home">
      <img class="brand-symbol" src="{prefix}assets/exit-mark.svg" alt="" width="68" height="68">
      <span class="brand-words"><span class="brand-line">EXIT</span><span class="brand-line">MISSION</span><span class="brand-tag">STRATEGIC CONTROL.<br>HUMAN FREEDOM.</span></span>
    </a>
    <nav class="nav" aria-label="Primary navigation">{main}</nav>
    <button class="menu-toggle" type="button" aria-controls="mobile-menu" aria-label="Open menu" aria-expanded="false"><span aria-hidden="true"></span></button>
  </div>
  <nav class="shell directory" id="mobile-menu" aria-label="All pages" hidden>
{columns}
  </nav>
</header>'''
    footer = f'''<footer class="site-footer" lang="en">
  <nav class="shell directory" aria-label="Footer navigation">
{columns}
  </nav>
  <div class="shell site-boundary"><p class="footer-brand">The Exit Mission</p><p><a href="{prefix}has.html">Research and consent</a> · Research participation is not sold.</p></div>
  <div class="shell footer-bottom"><span>© 2026 The Exit Mission · High Priority AS</span><span>Control is built. Not given.</span></div>
</footer>'''
    blocks = [("header", "site-header", header)]
    if page != "index.html":
        blocks.append(("footer", "site-footer", footer))
    for tag, cls, replacement in blocks:
        doc, count = re.subn(fr'<{tag} class="{cls}\b[^>]*>.*?</{tag}>', lambda _: replacement, doc, flags=re.S)
        if count != 1:
            raise ValueError(f"{page}: expected one {tag}")
    return doc


if __name__ == "__main__":
    stale = []
    for path in [*ROOT.glob("*.html"), *(ROOT / "articles").glob("*.html")]:
        if path.name in SKIP:
            continue
        source = path.read_text(encoding="utf-8")
        revised = render(path, source)
        if source != revised:
            if "--write" in sys.argv:
                path.write_text(revised, encoding="utf-8", newline="\n")
            else:
                stale.append(path.name)
    if stale:
        sys.exit("Run python navigation.py --write for " + ", ".join(stale))
    print("Navigation is consistent.")
