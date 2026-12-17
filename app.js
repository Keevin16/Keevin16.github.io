(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeURL = value => /^(https?:\/\/|mailto:|#|\.?\/(?!\/)|[\w.-]+\/)/i.test(value || '') ? value : '#';
  const link = (url, label, external = true) => '<a href="'+escape(safeURL(url))+'"'+(external ? ' target="_blank" rel="noopener noreferrer"' : '')+'>'+escape(label)+'</a>';

  // **bold** and [label](url) inside bio paragraphs
  function inline(text) {
    return String(text).split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map(part => {
      if (part.startsWith('**') && part.endsWith('**')) return '<strong>'+escape(part.slice(2,-2))+'</strong>';
      const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      return match ? link(match[2],match[1]) : escape(part);
    }).join('');
  }

  const names = {about:'About', projects:'Projects', experience:'Experience', skills:'Skills'};
  const data = window.DATA, profile = data.profile;

  const row = item => '<li><span class="experience-date">'+escape(item.when)+'</span><div><strong>'+(item.url ? link(item.url,item.where) : escape(item.where))+'</strong><p>'+escape(item.role)+'</p></div></li>';
  const section = (title, body) => '<section class="experience-section"><h2>'+escape(title)+'</h2>'+body+'</section>';

  function showView() {
    const route = location.hash.slice(1);
    if (route === 'main') return;
    const current = names[route] ? route : 'about';
    for (const view of document.querySelectorAll('.view')) view.hidden = view.id !== current;
    for (const anchor of document.querySelectorAll('header nav a')) {
      if (anchor.hash === '#'+current) anchor.setAttribute('aria-current','page');
      else anchor.removeAttribute('aria-current');
    }
    document.title = profile.name+' · '+names[current];
    window.scrollTo({top:0,behavior:'instant'});
  }

  document.querySelector('#about').innerHTML =
    '<div class="bio"><img class="portrait" src="'+escape(safeURL(data.about.portrait))+'" width="108" height="144" alt="'+escape(profile.name)+'">'+
    data.about.paragraphs.map(p => '<p>'+inline(p)+'</p>').join('')+
    '</div><p class="email">Email: '+link('mailto:'+profile.email, profile.email, false)+'</p>';

  function projectItem(item, id) {
    const title = (item.url ? link(item.url,item.name) : '<strong>'+escape(item.name)+'</strong>')+
      (item.status ? ' <span class="status">'+escape(item.status)+'</span>' : '');
    const extras = ['code','mcp','paper','post'].filter(key => item[key]).map(key => '['+link(item[key],key)+']');
    if (item.note) extras.push(inline(item.note));
    // every image sits under the text; --ratio caps its height (see .project-image)
    const [w, h] = item.imageSize || [];
    const image = item.image ? '<figure class="project-image"'+(w ? ' style="--ratio:'+(w/h).toFixed(3)+'"' : '')+'><button type="button" class="zoom" aria-label="Enlarge image: '+escape(item.imageAlt || item.name)+'">'+
      '<img src="'+escape(safeURL(item.image))+'" alt="'+escape(item.imageAlt || item.name)+'"'+(w ? ' width="'+w+'" height="'+h+'"' : '')+' loading="lazy" decoding="async">'+
      '</button></figure>' : '';
    let head = '<div class="project-title">'+title+' <span class="secondary-links">'+extras.join(' ')+'</span></div>';
    // hackathon: trophy + placement ("1st place" → "1ST") beside the title, event underneath
    if (item.hackathon) head = '<div class="hack-row"><span class="trophy" role="img" aria-label="'+escape(item.hackathon)+'">'+
      '<svg aria-hidden="true"><use href="#trophy"/></svg><span>'+escape(item.hackathon.split(' ')[0].toUpperCase())+'</span></span>'+
      '<div>'+head+'<div class="hack-event"><strong>Hackathon winner</strong> · '+inline(item.event || '')+
      (item.teams ? ' · '+escape(item.teams)+' teams' : '')+'</div></div></div>';
    return '<li data-p="'+id+'"'+(item.hackathon ? ' class="is-hackathon"' : '')+'>'+head+'<p>'+escape(item.description)+'</p>'+image+'</li>';
  }

  // "2025-11" → months since year 0; no end = ongoing, runs to today
  const now = new Date(), today = now.getFullYear()*12+now.getMonth();
  const monthIndex = ym => +ym.slice(0,4)*12 + +ym.slice(5,7) - 1;
  const projects = [...data.projects.items].sort((a,b) => monthIndex(b.start)-monthIndex(a.start))
    .map((item, id) => ({item, id, from: monthIndex(item.start), to: item.end ? monthIndex(item.end) : today}));
  const firstYear = p => Math.floor(p.from/12);
  const projectYears = [...new Set(projects.map(firstYear))];

  // Left rail per year, Dec (top) → Jan (bottom), stretched over that year's projects.
  // Years stack with no gap, so the rail reads as one continuous line; a project spanning
  // New Year is drawn as one piece per year, joined at the boundary. Lanes are global so
  // the pieces line up; overlapping projects sit side by side.
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const lanes = [];  // earliest month used on each lane
  for (const p of [...projects].sort((a,b) => b.to-a.to)) {
    p.lane = lanes.findIndex(earliest => earliest > p.to);
    if (p.lane < 0) p.lane = lanes.length;
    lanes[p.lane] = p.from;
  }
  function rail(y) {
    const bars = projects.filter(p => p.from < (y+1)*12 && p.to >= y*12).map(p => {
      const from = Math.max(p.from, y*12) - y*12, to = Math.min(p.to, y*12+11) - y*12;
      const goesUp = p.to > y*12+11, goesDown = p.from < y*12;   // continues into the next / previous year
      // hackathons are a single dot on their month, everything else a bar
      // area: "ml" or ["agents","ml"] — a second area blends into the bar as a gradient
      const [area, area2] = [].concat(p.item.area);
      const cls = ['bar', 'area-'+area, area2 && 'mixed', p.item.hackathon && 'is-hackathon', goesUp && 'goes-up', goesDown && 'goes-down'].filter(Boolean).join(' ');
      return '<button type="button" class="'+cls+'" data-p="'+p.id+'" aria-label="'+escape(p.item.name)+'"'+
        ' style="--from:'+from+';--to:'+to+';--lane:'+p.lane+(area2 ? ';--c2:var(--area-'+escape(area2)+')' : '')+'"></button>';
    }).join('');
    const ticks = MONTHS.map((m,i) => '<span class="tick'+(i%3 ? '' : ' quarter')+'" style="--m:'+i+'">'+m+'</span>').join('');
    return '<aside class="year-rail"><div class="axis">'+ticks+bars+'</div><h2>'+y+'</h2></aside>';
  }
  const areas = data.projects.areas || {};
  const TROPHY = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="trophy" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+
    '<path d="M9.5 5h13v7.5a6.5 6.5 0 0 1-13 0z"/><path d="M9.5 7.5H6.2a3.6 3.6 0 0 0 4.1 5.6"/><path d="M22.5 7.5h3.3a3.6 3.6 0 0 1-4.1 5.6"/>'+
    '<path d="M16 19v4"/><path d="M12 23h8l1 4H11z"/><path d="M16 8.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke-width=".6"/></symbol></svg>';
  document.querySelector('#projects').innerHTML = TROPHY+'<h1>Projects</h1>'+
    '<ul class="legend">'+Object.entries(areas).map(([key,label]) => '<li class="area-'+escape(key)+'">'+escape(label)+'</li>').join('')+'<li class="legend-hackathon">hackathon</li></ul>'+
    '<div class="timeline">'+projectYears.map(y => '<section class="timeline-year">'+rail(y)+'<ul class="project-list">'+
      projects.filter(p => firstYear(p) === y).map(p => projectItem(p.item, p.id)).join('')+'</ul></section>').join('')+'</div>';

  const timeline = document.querySelector('#projects');
  const mark = (cls, id) => { for (const el of timeline.querySelectorAll('[data-p]')) el.classList.toggle(cls, el.dataset.p === id); };
  // hover a bar or a project → light its bar(s) and the project title
  const highlight = event => mark('hl', event.type === 'mouseout' ? null : event.target.closest?.('[data-p]')?.dataset.p);
  timeline.addEventListener('mouseover', highlight);
  timeline.addEventListener('mouseout', highlight);
  timeline.addEventListener('click', event => {
    const bar = event.target.closest?.('button.bar');
    if (bar) {
      const item = timeline.querySelector('li[data-p="'+bar.dataset.p+'"]');
      item.classList.remove('flash'); void item.offsetWidth; item.classList.add('flash');
      item.scrollIntoView({behavior:'smooth', block:'center'});
    }
    const zoom = event.target.closest?.('button.zoom');
    if (zoom) openLightbox(zoom.querySelector('img'));
  });
  timeline.addEventListener('animationend', event => event.target.classList.remove('flash'));

  // click an image → enlarged in a native <dialog>; Esc, the × or a click outside closes it
  let lightbox;
  function openLightbox(img) {
    if (!lightbox) {
      lightbox = document.createElement('dialog');
      lightbox.className = 'lightbox';
      lightbox.innerHTML = '<button type="button" class="lightbox-close" aria-label="Close">×</button><img alt=""><p></p>';
      lightbox.addEventListener('click', event => {
        if (event.target === lightbox || event.target.closest('.lightbox-close')) lightbox.close();
      });
      document.body.append(lightbox);
    }
    lightbox.querySelector('img').src = img.src;
    lightbox.querySelector('img').alt = img.alt;
    lightbox.querySelector('p').textContent = img.alt;
    lightbox.showModal();
  }

  document.querySelector('#experience').innerHTML = '<h1>Experience</h1>'+
    section('Work & Teaching', '<ul class="experience-list">'+data.experience.work.map(row).join('')+'</ul>')+
    section('Education', '<ul class="experience-list">'+data.experience.education.map(row).join('')+'</ul>')+
    section('Awards', '<ul class="service-list">'+data.experience.awards.map(a => '<li>'+inline(a)+'</li>').join('')+'</ul>')+
    section('Languages', '<ul class="service-list">'+data.experience.languages.map(a => '<li>'+inline(a)+'</li>').join('')+'</ul>');

  document.querySelector('#skills').innerHTML = '<h1>Skills</h1><ul class="experience-list">'+
    data.skills.groups.map(g => '<li><span class="experience-date">'+escape(g.name)+'</span><div>'+escape(g.items)+'</div></li>').join('')+'</ul>';

  document.querySelector('footer').innerHTML = [['githubUrl','GitHub'],['linkedinUrl','LinkedIn'],['resumeUrl','CV']]
    .filter(([key]) => profile[key]).map(([key,label]) => link(profile[key],label)).join('');

  window.addEventListener('hashchange', showView);
  document.addEventListener('click', event => {
    const anchor = event.target.closest('header a[href^="#"]');
    if (anchor && names[anchor.hash.slice(1)] && location.hash === anchor.hash) { event.preventDefault(); showView(); }
  });
  showView();
})();
