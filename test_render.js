/* node test_render.js — fails loudly if rendering breaks. No deps. */
const assert = require('assert');
const nodes = {};
const stub = sel => ({ id: sel.replace('#',''), innerHTML: '', setAttribute(){}, removeAttribute(){}, addEventListener(){} });
global.window = { addEventListener(){}, scrollTo(){} };
global.location = { hash: '' };
global.document = {
  querySelector: sel => nodes[sel] ||= stub(sel),
  querySelectorAll: () => [],
  addEventListener(){}
};
require('./data.js');
require('./app.js');

const about = nodes['#about'].innerHTML;
assert.match(about, /<strong>Kevin Abate<\/strong>/, 'bold markdown');
assert.match(about, /<a href="https:\/\/github\.com\/martinimarcello00\/SRE-agent"/, 'inline link markdown');
assert.match(about, /mailto:keevinabate@gmail\.com/, 'email');
assert.ok(!/345 tests/.test(about), 'test-count callout removed from bio');
assert.ok(!/\*\*|\]\(/.test(about), 'no unparsed markdown left: ' + about);

const projects = nodes['#projects'].innerHTML;
assert.strictEqual((projects.match(/<li data-p=/g) || []).length, window.DATA.projects.items.length, 'one li per project');
assert.match(projects, /\[<a href="https:\/\/github\.com\/martinimarcello00\/k8s-observability-mcp"[^>]*>mcp<\/a>\]/, 'secondary [mcp] link');
assert.match(projects, /<a href="https:\/\/github\.com\/Keevin16\/DivAid-DIMA"[^>]*>DivAid[^<]*<\/a>/, 'DivAid links to own repo');
const withImage = window.DATA.projects.items.filter(i => i.image);
assert.strictEqual((projects.match(/<img /g) || []).length, withImage.length, 'one img per project with an image');
for (const i of withImage) assert.ok(projects.includes('src="'+i.image+'" alt="'+i.imageAlt+'"'), 'image + alt for '+i.name);
for (const i of withImage) assert.ok(require('fs').existsSync(i.image), 'image file exists: '+i.image);
assert.match(projects, /SRE-agent"[^>]*>Autonomous Root Cause Analysis Agent<\/a> <span class="status">ongoing<\/span>/, 'ongoing tag next to RCA name');
const years = [...new Set(window.DATA.projects.items.map(i => i.start.slice(0,4)))];
for (const y of years) assert.match(projects, new RegExp('<h2>'+y+'</h2>'), 'year heading '+y);
assert.ok(projects.indexOf('<h2>2026</h2>') < projects.indexOf('<h2>2023</h2>'), 'newest year first');
assert.ok(!/class="period"/.test(projects), 'no period text');
const bar = name => new RegExp('<button type="button" class="bar[^"]*" data-p="\\d+" aria-label="'+name+'" style="([^"]+)"', 'g');
assert.strictEqual((projects.match(bar('Recommender System — Hybrid Stacking')) || []).length, 2, 'cross-year project gets a bar in each year');
assert.match(projects, /aria-label="Pythagoras[^"]*" style="--from:10;--to:10;/, 'one-month bar = November');
assert.match(projects, /aria-label="Codex Naturalis[^"]*" style="--from:2;--to:4;/, 'Mar–May bar');
assert.strictEqual((projects.match(/class="tick quarter" style="--m:0">Jan/g) || []).length, years.length, 'month axis per year');
// overlapping projects in the same year must not share a lane
const lanesOk = [...projects.matchAll(/<aside class="year-rail">(.*?)<\/aside>/g)].every(([, r]) => {
  const bars = [...r.matchAll(/--from:(\d+);--to:(\d+);--lane:(\d+)/g)].map(m => m.slice(1).map(Number));
  return bars.every(([f1,t1,l1], i) => bars.every(([f2,t2,l2], j) => i === j || l1 !== l2 || t1 < f2 || t2 < f1));
});
assert.ok(lanesOk, 'no overlapping bars on the same lane');
assert.match(projects, /class="bar area-ml goes-up"[^>]*aria-label="Recommender[^"]*" style="--from:10;--to:11;/, 'cross-year piece in 2025 continues up');
assert.match(projects, /class="bar area-ml goes-down"[^>]*aria-label="Recommender[^"]*" style="--from:0;--to:0;/, 'cross-year piece in 2026 continues down');
assert.ok(!/class="tip"/.test(projects), 'no hover card on the timeline');
assert.match(projects, /class="bar area-agents is-hackathon" data-p="\d+" aria-label="Pythagoras/, 'hackathon drawn as a dot');
for (const i of window.DATA.projects.items) for (const a of [].concat(i.area)) assert.ok(window.DATA.projects.areas[a], 'known area '+a+' for '+i.name);
assert.match(projects, /class="bar area-agents mixed"[^>]*aria-label="Autonomous Root Cause Analysis Agent" style="[^"]*--c2:var\(--area-ml\)"/, 'RCA bar blends agents + ml');
assert.strictEqual((projects.match(/<ul class="legend">/g) || []).length, 1, 'legend');
assert.ok(!/IntersectionObserver/.test(require('fs').readFileSync('app.js','utf8')), 'no scroll-spy');
assert.match(projects, /aria-label="Second Look[^"]*" style="--from:11;--to:11;/, 'Second Look in December');
assert.match(projects, /aria-label="Poli AI[^"]*" style="--from:11;--to:11;/, 'Poli AI in December');
for (const i of withImage) {
  const [w, h] = i.imageSize;
  assert.ok(projects.includes('alt="'+i.imageAlt+'" width="'+w+'" height="'+h+'"'), 'image size attrs for '+i.name);
}
assert.ok(!/img-side|img-wide|split-picker/.test(projects + require('fs').readFileSync('app.js','utf8')), 'one image position for all');
assert.match(projects, /<figure class="project-image" style="--ratio:1\.332">/, 'ratio drives image size (Codex 1075x807)');
assert.strictEqual((projects.match(/<button type="button" class="zoom"/g) || []).length, withImage.length, 'every image opens the lightbox');
const hacks = window.DATA.projects.items.filter(i => i.hackathon);
assert.strictEqual((projects.match(/<span class="trophy" role="img" aria-label="1st place">/g) || []).length, hacks.length, 'one trophy per hackathon');
assert.strictEqual((projects.match(/<strong>Hackathon winner<\/strong> · /g) || []).length, hacks.length, 'Hackathon winner line');
assert.match(projects, /<span>1ST<\/span>/, 'placement under the trophy');
assert.match(projects, /Reply Student Clash<\/a> @ Politecnico di Milano · 45 teams/, 'team count on the event line');
assert.match(projects, /<symbol id="trophy"/, 'trophy symbol defined once');
assert.ok(hacks.length >= 2, 'hackathons moved into projects');

const exp = nodes['#experience'].innerHTML;
assert.strictEqual((exp.match(/<section class="experience-section">/g) || []).length, 4, 'work + education + awards + languages');
assert.ok(!/Student Clash|MARE/.test(exp), 'hackathons no longer in awards');
assert.match(exp, /<a href="https:\/\/necst\.it\/"[^>]*>NECSTLab<\/a>/, 'NECSTLab links out');
assert.match(exp, /<a href="https:\/\/gdg\.community\.dev\/[^"]*"[^>]*>Google Developer Group PoliMi<\/a>/, 'GDG links out');
assert.match(exp, /Lead — GDG AI Hackathon/, 'GDG role updated to Lead');
assert.match(exp, /Informatica A/, 'current TA course');
assert.match(exp, /Sep 2025 — Dec 2026/, 'TA end date updated');

assert.match(nodes['#skills'].innerHTML, /LangGraph/, 'skills rendered');

const footer = nodes['footer'].innerHTML;
assert.match(footer, /href="assets\/Kevin_Abate_Resume\.pdf"/, 'relative CV url survives safeURL');
assert.ok(!/href="#"/.test(footer), 'no url got sanitised to #');

assert.strictEqual(document.title, 'Kevin Abate · About');
console.log('all checks passed');
