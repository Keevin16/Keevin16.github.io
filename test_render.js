/* node test_render.js — fails loudly if rendering breaks. No deps. */
const assert = require('assert');
const nodes = {};
const stub = sel => ({ id: sel.replace('#',''), innerHTML: '', setAttribute(){}, removeAttribute(){}, addEventListener(){}, classList: {remove(){}} });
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

const [projects, career] = nodes['#projects'].innerHTML.split('<div class="timeline-panel" data-panel="experience">');
assert.strictEqual((projects.match(/<li data-p=/g) || []).length, window.DATA.projects.items.length, 'one li per project');
assert.match(projects, /\[<a href="https:\/\/github\.com\/martinimarcello00\/k8s-observability-mcp"[^>]*>mcp<\/a>\]/, 'secondary [mcp] link');
assert.match(projects, /<a href="https:\/\/github\.com\/Keevin16\/DivAid-DIMA"[^>]*>DivAid[^<]*<\/a>/, 'DivAid links to own repo');
const withImage = window.DATA.projects.items.filter(i => i.image);
assert.strictEqual((projects.match(/<img /g) || []).length, withImage.length, 'one img per project with an image');
for (const i of withImage) assert.ok(projects.includes('src="'+i.image+'" alt="'+i.imageAlt+'"'), 'image + alt for '+i.name);
for (const i of withImage) assert.ok(require('fs').existsSync(i.image), 'image file exists: '+i.image);
assert.match(projects, /SRE-agent"[^>]*>Orcrist: [^<"]*<\/a> <span class="status">ongoing<\/span>/, 'ongoing tag next to RCA name');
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
assert.match(projects, /class="bar area-agents mixed"[^>]*aria-label="Orcrist: [^<"]*" style="[^"]*--c2:var\(--area-ml\)"/, 'RCA bar blends agents + ml');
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

// Education and Experience side of the switch
assert.match(projects, /data-show="projects">Projects<.*data-show="experience">Education and Experience</, 'switch');
const jobs = [...window.DATA.experience.work, ...window.DATA.experience.education];
assert.strictEqual((career.match(/<li data-p=/g) || []).length, jobs.length, 'one li per job / degree');
for (const j of jobs) assert.ok(window.DATA.experience.areas[j.area], 'known area for '+j.where);
for (const y of [2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026]) assert.ok(career.includes('<h2>'+y+'</h2>'), 'no gap in the years: '+y);
assert.strictEqual((career.match(/aria-label="B\.Sc\./g) || []).length, 4, 'B.Sc. bar runs through 2021-2024');
assert.ok(!/hackathon/.test(career), 'no hackathon legend here');
assert.ok(!/Teaching Assistant[^<]*<\/strong> <span class="status">/.test(career), 'TA no longer ongoing');
assert.match(career, /class="edge edge-left" data-show="experience".*class="edge edge-right" data-show="projects"/, 'page edges switch timeline');
for (const j of jobs) assert.ok(career.includes('<span class="entry-date">'+j.when+'</span>'), 'dates on the timeline: '+j.when);
assert.match(career, /<a href="https:\/\/gdgaihack\.com\/"[^>]*>GDG AI Hackathon<\/a>/, 'link inside details');
for (const j of jobs) assert.ok(j.details, 'details for '+j.role);
assert.match(projects, /\[<a href="https:\/\/huggingface\.co\/[^"]*"[^>]*>dataset<\/a>\]/, 'RCA dataset link');
assert.ok(!/entry-date/.test(projects), 'no dates on projects');
const ids = [...(projects+career).matchAll(/<li data-p="(\d+)"/g)].map(m => m[1]);
assert.strictEqual(new Set(ids).size, ids.length, 'ids unique across both timelines');

assert.match(career, /<a href="https:\/\/necst\.it\/"[^>]*>NECSTLab<\/a>/, 'NECSTLab links out');
assert.match(career, /<a href="https:\/\/gdg\.community\.dev\/[^"]*"[^>]*>Google Developer Group PoliMi<\/a>/, 'GDG links out');
assert.match(career, /<strong>High School Diploma — Applied Sciences<\/strong>/, 'high school, not a link');
const eduLanes = [...career.matchAll(/class="bar area-education[^>]*--lane:(\d+)/g)].map(m => m[1]);
assert.ok(eduLanes.length && eduLanes.every(l => l === '0'), 'all degrees on the lane next to the axis');
assert.ok(!/over three years/.test(career), 'GDG wording');
assert.ok(!nodes['#experience'] && !/#experience|id="experience"/.test(require('fs').readFileSync('index.html','utf8')), 'Experience page removed');
assert.match(nodes['#skills'].innerHTML, /Italian \(native\)/, 'spoken languages under skills');
assert.match(nodes['#skills'].innerHTML, /LangGraph/, 'skills rendered');

const footer = nodes['footer'].innerHTML;
assert.match(footer, /href="assets\/Kevin_Abate_Resume\.pdf"/, 'relative CV url survives safeURL');
assert.ok(!/href="#"/.test(footer), 'no url got sanitised to #');

assert.strictEqual(document.title, 'Kevin Abate · About');
console.log('all checks passed');
