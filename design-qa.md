# Shared navigation, 29 December 2026

Local Chrome checked 29 public documents at 390, 430, 768, 1024, 1440 and 1920 CSS pixels. The 174 checks covered page width with the menu open and closed, link fit, menu dismissal, focus return, images and disclosure controls. The homepage and an article also opened the course through the menu. Mission Plan keyboard checks used Enter, Tab and Escape at 390 and 1440 pixels.

The full twelve-lesson journey passed on 390, 768 and 1440 pixel screens using synthetic examples. Tests covered local persistence, export, import, reset and recovery. The course made no external requests. External services were blocked during the layout checks, including the CDN used by optional account features. Authenticated sync and production have not been verified.

The preview also passed a navigation journey through the homepage, plan, audit, control room, sprint setup, FAQ, course and privacy pages at 320, 390, 768, 1024, 1440 and 1920 pixels.

Run python navigation.py --write after editing the shared directory. Run python navigation.py to detect drift and python validate.py --decode --release to verify the recorded site fingerprint.

The editorial follow-up repeated the 174 layout checks and the full course journey. Opening the files directly in Chrome also passed at 320, 390, 768, 1024, 1440 and 1920 pixels. This path covered About, Philosophy, the eight steps on Mission Plan, keyboard expansion and navigation to Daily Mission.

## Historical results

# EXIT homepage hero v43 — design QA

The approved rainy-city artwork remains unchanged. Desktop retains the full-bleed scene, the original right-side copy field and both live CTAs.

At widths below 900 CSS pixels, v43 gives the artwork a bounded first row and places the live copy in the following row. The lower image edge fades into the existing dark field. The hero can grow vertically when the copy needs more room, so the headline and actions remain reachable.

Production QA ran in GitHub Actions Chromium with Playwright 1.55.0 on 2026-10-06:

- **390 × 844 mobile:** the hero is 390 × 844. Both 50-pixel CTAs fit in the viewport; the secondary CTA ends at y=747. The full headline, supporting copy and both buttons are visible.
- **1440 × 900 desktop:** the hero remains 1440 × 900, with the approved image composition and both CTAs intact.
- The GitHub Pages launch validator passed, including full WebP decode and expected image dimensions.

Screenshots and viewport metrics are saved under `qa/live` on the repository's QA branch.

Result: passed for the v43 mobile layout and desktop regression check.
