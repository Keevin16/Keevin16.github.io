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

  const names = {about:'About', projects:'Projects, Education and Experience', skills:'Skills'};
  const data = window.DATA, profile = data.profile;

  function showView() {
    const route = location.hash.slice(1);
    if (route === 'main') return;
    const current = route === 'experience' ? 'projects' : names[route] ? route : 'about';
    for (const view of document.querySelectorAll('.view')) view.hidden = view.id !== current;
    for (const anchor of document.querySelectorAll('header nav a')) {
      if (anchor.hash === '#'+current) anchor.setAttribute('aria-current','page');
      else anchor.removeAttribute('aria-current');
    }
    document.title = profile.name+' · '+names[current];
    document.querySelector('#projects').classList.remove('slide');  // slide only when switching, not on arrival
    showTimeline(route === 'experience' ? 'experience' : 'projects');  // #experience links straight to the second timeline
    window.scrollTo({top:0,behavior:'instant'});
  }

  document.querySelector('#about').innerHTML =
    '<div class="bio"><img class="portrait" src="'+escape(safeURL(data.about.portrait))+'" width="108" height="144" alt="'+escape(profile.name)+'">'+
    data.about.paragraphs.map(p => '<p>'+inline(p)+'</p>').join('')+
    '</div><p class="email">Email: '+link('mailto:'+profile.email, profile.email, false)+'</p>';

  function projectItem(item, id) {
    const title = (item.url ? link(item.url,item.name) : '<strong>'+escape(item.name)+'</strong>')+
      (item.status ? ' <span class="status">'+escape(item.status)+'</span>' : '');
    const extras = ['code','mcp','dataset','paper','post'].filter(key => item[key]).map(key => '['+link(item[key],key)+']');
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
    let body = head+'<p>'+escape(item.description)+'</p>'+(item.details ? '<p>'+inline(item.details)+'</p>' : '')+image;
    // jobs and degrees carry their dates in a first column; projects don't
    if (item.when) body = '<span class="entry-date">'+escape(item.when)+'</span><div>'+body+'</div>';
    return '<li data-p="'+id+'"'+(item.hackathon ? ' class="is-hackathon"' : '')+'>'+body+'</li>';
  }

  // "2025-11" → months since year 0; no end = ongoing, runs to today
  const now = new Date(), today = now.getFullYear()*12+now.getMonth();
  const monthIndex = ym => +ym.slice(0,4)*12 + +ym.slice(5,7) - 1;
  const yearOf = month => Math.floor(month/12);
  let nextId = 0;  // ids are unique across the two timelines

  // Left rail per year, Dec (top) → Jan (bottom), stretched over that year's projects.
  // Years stack with no gap, so the rail reads as one continuous line; a project spanning
  // New Year is drawn as one piece per year, joined at the boundary. Lanes are global so
  // the pieces line up; overlapping projects sit side by side.
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function assignLanes(entries) {
    const lanes = [];  // earliest month used on each lane
    // education goes first, so degrees share the lane next to the axis
    const degree = p => p.item.area === 'education';
    for (const p of [...entries].sort((a,b) => degree(b)-degree(a) || b.to-a.to)) {
      p.lane = lanes.findIndex(earliest => earliest > p.to);
      if (p.lane < 0) p.lane = lanes.length;
      lanes[p.lane] = p.from;
    }
  }
  function rail(y, entries) {
    const bars = entries.filter(p => p.from < (y+1)*12 && p.to >= y*12).map(p => {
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
  // one switchable panel: legend + timeline. Years without entries stay (compact) so the line never breaks
  function timelinePanel(key, areas, items) {
    const entries = [...items].sort((a,b) => monthIndex(b.start)-monthIndex(a.start))
      .map(item => ({item, id: nextId++, from: monthIndex(item.start), to: item.end ? Math.min(monthIndex(item.end), today) : today}));
    assignLanes(entries);
    const last = yearOf(Math.max(...entries.map(p => p.to))), first = yearOf(Math.min(...entries.map(p => p.from)));
    const years = Array.from({length: last-first+1}, (_,i) => last-i);
    return '<div class="timeline-panel" data-panel="'+key+'"><ul class="legend">'+
      Object.entries(areas).map(([area,label]) => '<li class="area-'+escape(area)+'">'+escape(label)+'</li>').join('')+
      (items.some(i => i.hackathon) ? '<li class="legend-hackathon">hackathon</li>' : '')+'</ul><div class="timeline">'+
      years.map(y => {
        const own = entries.filter(p => yearOf(p.from) === y);
        return '<section class="timeline-year'+(own.length ? '' : ' empty')+'">'+rail(y, entries)+
          (own.length ? '<ul class="project-list">'+own.map(p => projectItem(p.item, p.id)).join('')+'</ul>' : '')+'</section>';
      }).join('')+'</div></div>';
  }
  // degrees are titled by the degree, jobs by the place
  const ongoing = e => !e.end || monthIndex(e.end) > today ? 'ongoing' : '';
  const experienceItems = [
    ...data.experience.work.map(e => ({...e, name: e.where, description: e.role, status: ongoing(e)})),
    ...data.experience.education.map(e => ({...e, name: e.role, description: e.where, status: ongoing(e)}))
  ];
  const TROPHY = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="trophy" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+
    '<path d="M9.5 5h13v7.5a6.5 6.5 0 0 1-13 0z"/><path d="M9.5 7.5H6.2a3.6 3.6 0 0 0 4.1 5.6"/><path d="M22.5 7.5h3.3a3.6 3.6 0 0 1-4.1 5.6"/>'+
    '<path d="M16 19v4"/><path d="M12 23h8l1 4H11z"/><path d="M16 8.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke-width=".6"/></symbol></svg>';
  document.querySelector('#projects').innerHTML = TROPHY+
    '<h1 class="switch"><button type="button" data-show="projects">Projects</button><span aria-hidden="true">/</span>'+
    '<button type="button" data-show="experience">Education and Experience</button></h1>'+
    timelinePanel('projects', data.projects.areas, data.projects.items)+
    timelinePanel('experience', data.experience.areas, experienceItems)+
    // the edge next to the timeline pushes it across the page: left for Projects, right (mirrored) for Education and Experience
    '<button type="button" class="edge edge-left" data-show="experience"><span aria-hidden="true">→</span><span class="edge-label">Education and Experience</span></button>'+
    '<button type="button" class="edge edge-right" data-show="projects"><span aria-hidden="true">←</span><span class="edge-label">Projects</span></button>';

  function showTimeline(key) {
    for (const panel of document.querySelectorAll('.timeline-panel')) panel.hidden = panel.dataset.panel !== key;
    for (const button of document.querySelectorAll('.switch button')) button.setAttribute('aria-pressed', button.dataset.show === key);
    for (const edge of document.querySelectorAll('.edge')) edge.hidden = edge.dataset.show === key;
  }

  const timeline = document.querySelector('#projects');
  const mark = (cls, id) => { for (const el of timeline.querySelectorAll('[data-p]')) el.classList.toggle(cls, el.dataset.p === id); };
  // hover a bar or a project → light its bar(s) and the project title
  const highlight = event => mark('hl', event.type === 'mouseout' ? null : event.target.closest?.('[data-p]')?.dataset.p);
  timeline.addEventListener('mouseover', highlight);
  timeline.addEventListener('mouseout', highlight);
  timeline.addEventListener('click', event => {
    const tab = event.target.closest?.('[data-show]');
    if (tab) {
      timeline.classList.add('slide');
      showTimeline(tab.dataset.show);
      // the two timelines have different lengths: from further down, restart at the heading
      window.scrollTo({top: Math.min(window.scrollY, timeline.offsetTop-28), behavior:'instant'});
    }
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
