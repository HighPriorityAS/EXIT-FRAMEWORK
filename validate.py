"""Launch gate: routes, anchors, image integrity, and the active design system."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import hashlib
import json
import sys

ROOT = Path(__file__).resolve().parent
EXPECTED = '6d0945b63ed840bc5918113a95add5b81535475baf92e2bd111ca68395fa4a4d'
EXPECTED_MOBILE = '1b5bb9acb4920fb9b5eef57076f9075b4fb89f0ad9272ac826defe678ced48e2'
errors = []
INTERNAL_HTML = {'qa-viewport.html', 'decision-ledger.html', 'mimir-hud.html'}
LAUNCH_LOOP_PAGES = {'chaos-audit.html', 'minimum-viable-day.html', 'daily-mission.html', '30-day-control-sprint.html', 'control-room.html', 'account.html', 'articles/chaos-is-not-random.html'}

CORE_MANIFEST_FILES = (
    'styles.css',
    'portal-hero.css',
    'launch-loop.css',
    'site.js',
    'mission-transition.js',
    'mimir-learning-engine.js',
    'mimir-mission-transition-program.js',
    'mimir-learning-ui.js',
    'launch-config.js',
    'launch-metrics.js',
    'conversion.js',
    'chaos-audit.js',
    'minimum-viable-day.js',
    'daily-mission.js',
    '30-day-control-sprint.js',
    'control-room.js',
    'exit-state.js',
    'account.js',
    'CNAME',
    'assets/exit-framework-hero-source.jpg',
    'assets/exit-portal-hero-v22.webp',
    'assets/exit-portal-mobile-clean-v23.svg',
    'assets/exit-portal-approved-desktop-v24.webp',
    'assets/exit-portal-approved-mobile-v24.webp',
    'assets/exit-hero-approved-v37.webp',
    'assets/exit-hero-final-1672.webp',
    'assets/exit-hero-final-1088.webp',
    'assets/exit-mark.svg',
    'assets/ibm-plex-mono-regular.ttf',
)


def public_html_paths():
    paths = list(ROOT.glob('*.html')) + list((ROOT / 'articles').glob('*.html'))
    return [p for p in paths if p.name not in INTERNAL_HTML]


def site_manifest():
    paths = public_html_paths()
    paths += [ROOT / p for p in CORE_MANIFEST_FILES]
    manifest = {}
    for path in paths:
        data = (
            path.read_text(encoding='utf-8').encode('utf-8')
            if path.suffix in ('.html', '.css', '.js') or path.name == 'CNAME'
            else path.read_bytes()
        )
        manifest[path.relative_to(ROOT).as_posix()] = hashlib.sha256(data).hexdigest()
    return manifest


def site_digest():
    return hashlib.sha256(json.dumps(site_manifest(), sort_keys=True, separators=(',', ':')).encode()).hexdigest()


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(); self.path=path; self.ids=set(); self.refs=[]; self.styles=[]; self.images=[]; self.h1=0
        self.feed(path.read_text(encoding='utf-8'))
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if a.get('id'):
            if a['id'] in self.ids: errors.append(f'{self.path.name}: duplicate id {a["id"]}')
            self.ids.add(a['id'])
        if tag=='h1': self.h1+=1
        if tag=='link' and a.get('rel')=='stylesheet': self.styles.append(a.get('href'))
        if tag=='img': self.images.append(a)
        for key in ('src','href'):
            if a.get(key): self.refs.append(a[key])


pages={p.resolve():Page(p) for p in public_html_paths()}
for path,page in pages.items():
    rel=path.relative_to(ROOT).as_posix()
    if page.h1!=1: errors.append(f'{rel}: expected one H1')
    style_names=[Path(urlsplit(href).path).name for href in page.styles]
    if 'styles.css' not in style_names: errors.append(f'{rel}: shared stylesheet missing')
    allowed_styles={'styles.css','launch-loop.css'}
    if rel=='index.html': allowed_styles.add('portal-hero.css')
    extras=[name for name in style_names if name not in allowed_styles]
    if extras: errors.append(f'{rel}: unexpected stylesheet(s): {", ".join(extras)}')
    if rel=='index.html' and 'portal-hero.css' not in style_names: errors.append('index.html: portal hero stylesheet missing')
    uses_launch_loop=rel in LAUNCH_LOOP_PAGES
    if uses_launch_loop and 'launch-loop.css' not in style_names: errors.append(f'{rel}: launch-loop stylesheet missing')
    if not uses_launch_loop and 'launch-loop.css' in style_names: errors.append(f'{rel}: launch-loop stylesheet loaded outside launch flow')
    for raw in page.refs:
        u=urlsplit(raw)
        if u.scheme or u.netloc: continue
        target=(ROOT/u.path.lstrip('/') if u.path.startswith('/') else path.parent/unquote(u.path)).resolve() if u.path else path
        if target.is_dir(): target=target/'index.html'
        if not target.is_relative_to(ROOT) or not target.exists(): errors.append(f'{rel}: missing/outside link {raw}')
        elif u.fragment and target in pages and unquote(u.fragment) not in pages[target].ids: errors.append(f'{rel}: missing anchor {raw}')
    for im in page.images:
        if 'alt' not in im or not all(im.get(a) for a in ('width','height')): errors.append(f'{rel}: image lacks alt/dimensions')
    if rel!='index.html' and 'Research participation is not sold.' not in path.read_text(encoding='utf-8'): errors.append(f'{rel}: research boundary missing')
    if 'Exit Framework' in path.read_text(encoding='utf-8') or 'EXIT FRAMEWORK' in path.read_text(encoding='utf-8'): errors.append(f'{rel}: deprecated brand copy')

image=ROOT/'assets/exit-portal-approved-desktop-v24.webp'
actual=hashlib.sha256(image.read_bytes()).hexdigest()
mobile_image=ROOT/'assets/exit-portal-approved-mobile-v24.webp'
mobile_actual=hashlib.sha256(mobile_image.read_bytes()).hexdigest()
if actual!=EXPECTED: errors.append('Desktop hero source SHA-256 changed')
if mobile_actual!=EXPECTED_MOBILE: errors.append('Mobile hero source SHA-256 changed')
if '--decode' in sys.argv:
    from PIL import Image
    with Image.open(image) as im:
        im.load()
        if im.size!=(1920,1080) or im.format!='WEBP': errors.append('Incorrect desktop hero dimensions/format')
    with Image.open(mobile_image) as im:
        im.load()
        if im.size!=(768,806) or im.format!='WEBP': errors.append('Incorrect mobile hero dimensions/format')

# Historical clean artwork remains in the repository for provenance, but the v28
# homepage no longer flattens the hero into one image.
clean_image=ROOT/'assets/exit-portal-clean-v26.webp'
if hashlib.sha256(clean_image.read_bytes()).hexdigest()!='eb36596042d2ffcf2c4251ce8d2e5927c7e68770b3155832f57d7529dd8cf3cd': errors.append('Clean hero SHA-256 changed')
if '--decode' in sys.argv:
    with Image.open(clean_image) as im:
        im.load()
        if im.size!=(1672,941) or im.format!='WEBP': errors.append('Incorrect clean hero dimensions/format')

# Preserve framework.html as a stable URL; its visible name is Mission Plan.
text=(ROOT/'framework.html').read_text(encoding='utf-8')
import re
loop_start=text.find('id="operating-loop"')
loop_end=text.find('</section>', loop_start)
loop_text=text[loop_start:loop_end] if loop_start!=-1 and loop_end!=-1 else ''
pattern=r'\d\d / (Stabilize|Observe|Separate|Choose|Execute|Measure|Document|Adjust)'
if re.findall(pattern,loop_text)!=['Stabilize','Observe','Separate','Choose','Execute','Measure','Document','Adjust']:
    errors.append('framework.html: method order changed')

# Homepage v43 uses the approved rainy-city scene with visible HTML typography and CTAs.
text=(ROOT/'index.html').read_text(encoding='utf-8')
for required in (
    '<section class="portal-hero"',
    '<h1 class="portal-hero-title" id="hero-title">',
    'Strategic control,',
    'human freedom.',
    'Join the mission',
    'portal-hero.css?v=43',
    '<img class="portal-scene-art"',
    'assets/exit-hero-final-1672.webp',
    'data-scene="final"',
    'aria-label="Primary navigation"',
):
    if required not in text: errors.append(f'Homepage missing {required}')
for forbidden in (
    '<img class="portal-hero-art"',
    'class="portal-subject"',
    'class="launch-section"',
    '<footer class="site-footer"',
    '<p class="portal-eyebrow">',
):
    if forbidden in text: errors.append(f'Portal homepage contains flattened/below-fold content: {forbidden}')

if '--decode' in sys.argv:
    for name, size in (('exit-hero-final-1672.webp', (1672, 941)), ('exit-hero-final-1088.webp', (1088, 612))):
        with Image.open(ROOT/'assets'/name) as im:
            im.load()
            if im.size != size or im.format != 'WEBP': errors.append(f'Incorrect final hero dimensions/format: {name}')

portal_css=(ROOT/'portal-hero.css').read_text(encoding='utf-8')
for required in (
    '.home{',
    'overflow:hidden',
    'height:100svh',
    '.portal-principles',
):
    if required not in portal_css: errors.append(f'Portal image contract missing: {required}')

css=(ROOT/'styles.css').read_text(encoding='utf-8')
js=(ROOT/'site.js').read_text(encoding='utf-8')
if '!important' in css or 'data:image' in css: errors.append('Competing style/hero logic found')
if 'fetch(' in js: errors.append('Unexpected network integration logic in site.js')
# Mission brand and decorative map contract.
mission_map = ROOT / 'assets/mission-operations-map.svg'
if not mission_map.exists(): errors.append('Mission planning map asset missing')
else:
    map_text = mission_map.read_text(encoding='utf-8')
    if '<svg' not in map_text or 'viewBox=' not in map_text:
        errors.append('Mission map does not contain an SVG viewBox')
if 'mission-operations-map.svg' not in (ROOT/'styles.css').read_text(encoding='utf-8'):
    errors.append('Mission operations map is not connected to interior pages')
if 'mission-operations-map.svg' not in (ROOT/'portal-hero.css').read_text(encoding='utf-8'):
    errors.append('Mission operations map is not connected to the homepage')
for public_path in public_html_paths():
    page_text = public_path.read_text(encoding='utf-8')
    if 'Exit Framework' in page_text or 'EXIT FRAMEWORK' in page_text:
        errors.append(f'{public_path.relative_to(ROOT)}: legacy brand remains')

if (ROOT/'CNAME').read_text().strip()!='theexitmission.com': errors.append('Domain mismatch')

site_config=json.loads((ROOT/'vercel.json').read_text())
legacy_redirect=next((r for r in site_config.get('redirects',[]) if r.get('source')=='/:path*' and r.get('destination')=='https://theexitmission.com/:path*'),None)
if not legacy_redirect or legacy_redirect.get('statusCode')!=301 or {'type':'host','value':r'chaosexit\.com'} not in legacy_redirect.get('has',[]):
    errors.append('Legacy domain redirect must be a host-scoped 301 preserving the request path')
if 'https://theexitmission.com/sitemap.xml' not in (ROOT/'robots.txt').read_text():
    errors.append('Robots sitemap must use the canonical domain')
if 'https://chaosexit.com' in (ROOT/'sitemap.xml').read_text():
    errors.append('Sitemap contains a legacy canonical URL')

if '--release' in sys.argv:
    report=json.loads((ROOT/'qa-results.json').read_text())
    if report.get('result')!='passed' or report.get('widths')!=[390,430,768,1024,1440,1920]: errors.append('Mandatory browser QA has not passed')
    if report.get('image_sha256')!=EXPECTED: errors.append('Browser QA references different desktop artwork')
    if report.get('mobile_image_sha256')!=EXPECTED_MOBILE: errors.append('Browser QA references different mobile artwork')
    if report.get('site_sha256')!=site_digest():
        expected=report.get('site_manifest',{})
        actual_manifest=site_manifest()
        changed=[name for name in sorted(set(expected)|set(actual_manifest)) if expected.get(name)!=actual_manifest.get(name)]
        errors.append('Site changed after browser QA: '+', '.join(changed))
if errors:
    print('\n'.join(errors));raise SystemExit(1)
print(f'PASS: {len(pages)} public pages; local routes and anchors; active design system; H1s; eight-step Mission Cycle; research boundary; preserved historical hero assets'+('; full pixel decode' if '--decode' in sys.argv else ''))
