// Publish only public routes, their runtime dependencies and the asset catalogue.
const fs = require('node:fs');
const path = require('node:path');
const files = [
  '30-day-control-sprint.html',
  '30-day-control-sprint.js',
  '404.html',
  'CNAME',
  'about.html',
  'account.html',
  'account.js',
  'app/app.css',
  'app/app.js',
  'app/index.html',
  'app/manifest.webmanifest',
  'app/shift.js',
  'app/sw.js',
  'applications.html',
  'articles.html',
  'articles/chaos-audit.html',
  'articles/chaos-is-not-random.html',
  'articles/discipline-creates-freedom.html',
  'articles/environment-shapes-outcome.html',
  'articles/identity-is-a-daily-decision.html',
  'articles/minimum-viable-day.html',
  'articles/proof-loop.html',
  'chaos-audit.html',
  'chaos-audit.js',
  'control-room.html',
  'control-room.js',
  'control-sprint.html',
  'conversion.js',
  'daily-mission.html',
  'daily-mission.js',
  'exit-state.js',
  'faq.html',
  'founders.html',
  'framework.html',
  'has.html',
  'index.html',
  'launch-config.js',
  'launch-loop.css',
  'launch-metrics.js',
  'lexicon.html',
  'membership.html',
  'mimir-learning-engine.js',
  'mimir-learning-ui.js',
  'mimir-mission-transition-program.js',
  'minimum-viable-day.html',
  'minimum-viable-day.js',
  'mission-transition.html',
  'mission-transition.js',
  'philosophy.html',
  'portal-hero.css',
  'privacy.html',
  'robots.txt',
  'site.js',
  'sitemap.xml',
  'sprint-access.html',
  'styles.css',
];
const out = path.join(__dirname, 'dist');
fs.mkdirSync(out);
for (const file of files) {
  const target = path.join(out, file);
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.copyFileSync(path.join(__dirname, file), target);
}
fs.cpSync(path.join(__dirname, 'assets'), path.join(out, 'assets'), {recursive: true});
