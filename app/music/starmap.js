// The music map: every song you've played as a star, clustered by artist, with new ones to try around them
(() => {
  document.body.insertAdjacentHTML('beforeend', `<div id="starmap" role="dialog" aria-label="Music map" hidden>
<canvas tabindex="0" aria-label="Your songs as stars. Drag to move, scroll to zoom, click a star."></canvas>
<header><h2>Your music map</h2>
<div class="chips" id="mapfilter" role="group" aria-label="Show"></div>
<input class="field" id="mapfind" placeholder="Find a song or artist" aria-label="Find a song or artist" autocomplete="off" spellcheck="false"></header>
<div class="tools">
<button type="button" id="maplasso">Circle a mix</button><button type="button" id="mapsurprise">Surprise me</button>
<button type="button" id="mapreplay">Replay my history</button><button type="button" id="mapcolour"></button><button type="button" id="maphome">Fit to screen</button></div>
<aside id="mapnew" aria-label="New for you"></aside>
<button type="button" id="mapopen">New for you</button>
<button type="button" id="mapx" aria-label="Close the map">×</button>
<div id="mapcard" hidden></div><div id="maptip" hidden></div><p id="mapnote" role="status"></p></div>`);
  const root = $('starmap'), cv = root.querySelector('canvas'), g = cv.getContext('2d');
  const COLOURS = ['#ff4fa3', '#3fe0d0', '#b07cff', '#ffb14a', '#6f8bff', '#7df29a', '#ff7a5c', '#f6e05e', '#ff6fe0', '#5ad1ff'];
  const load = (k, d) => { try { return JSON.parse(localStorage[k]) || d; } catch (e) { return d; } };
  let moved = load('mapPos', {}), byGenre = localStorage.mapColour === 'genre';
  let stars = [], artists = [], ghosts = [], dust = [], bursts = [], W = 0, H = 0, raf = 0, filter = 'all', found = '';
  let cam = { x: 0, y: 0, z: 1 }, goal = null, speed = { x: 0, y: 0 }, mouse = { x: -999, y: -999 }, hover = null, picked = null;
  let down = null, lasso = null, lassoOn = false, chosen = new Set(), replay = null, playingKey = '';

  // ---- glows are painted once per colour and reused ----
  const sprites = {};
  const glow = c => sprites[c] || (sprites[c] = (() => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const x = s.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, c + 'cc'); f.addColorStop(.35, c + '44'); f.addColorStop(1, c + '00');
    x.fillStyle = f; x.fillRect(0, 0, 64, 64); return s;
  })());

  // ---- where everything goes ----
  function build() {
    const songs = Object.values(stats).filter(s => s.secs >= 15).sort((a, b) => b.secs - a.secs).slice(0, 600);
    const groups = new Map();
    for (const s of songs) {
      const name = Discover.lead(s.artist) || 'Unknown', k = Discover.plain(name) || name;
      if (!groups.has(k)) groups.set(k, { key: k, name, songs: [], secs: 0, days: new Set() });
      const a = groups.get(k); a.songs.push(s); a.secs += s.secs;
      for (const d in s.log || {}) a.days.add(d);
    }
    artists = [...groups.values()].sort((a, b) => b.secs - a.secs);
    const kinds = [...new Set(artists.map(a => a.genre = Discover.genreOf(a.name) || 'Not known yet'))];
    artists.forEach((a, i) => {
      a.colour = COLOURS[(byGenre ? kinds.indexOf(a.genre) : i) % COLOURS.length];
      a.r = 26 + 17 * Math.sqrt(a.songs.length);
      const turn = i * 2.39996, far = 95 * Math.sqrt(i);
      a.x = Math.cos(turn) * far * 1.4; a.y = Math.sin(turn) * far;
    });
    // artists you play on the same days drift together; everyone keeps some room
    const top = artists.slice(0, 120), ties = [];
    for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) {
      let both = 0; for (const d of top[i].days) if (top[j].days.has(d)) both++;
      const share = both / (top[i].days.size + top[j].days.size - both || 1);
      const same = byGenre && top[i].genre === top[j].genre;
      if (share > .15 || same) ties.push([top[i], top[j], same ? .02 : share * .01]);
    }
    for (let round = 0; round < 160; round++) {
      for (const [a, b, pull] of ties) { const dx = b.x - a.x, dy = b.y - a.y; a.x += dx * pull; a.y += dy * pull; b.x -= dx * pull; b.y -= dy * pull; }
      for (let i = 0; i < artists.length; i++) for (let j = i + 1; j < artists.length; j++) {
        const a = artists[i], b = artists[j], dx = b.x - a.x || .1, dy = b.y - a.y || .1, gap = Math.hypot(dx, dy), need = a.r + b.r + 46;
        if (gap >= need) continue;
        const push = (need - gap) / gap / 2; a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
      }
    }
    const most = Math.max(...songs.map(s => s.secs), 1);
    stars = [];
    for (const a of artists) {
      if (!byGenre && moved[a.key]) [a.x, a.y] = moved[a.key];
      a.stars = a.songs.map((s, i) => {
        const turn = i * 2.39996 + a.name.length, far = i ? 15 * Math.sqrt(i) + 9 : 0;
        const star = { song: s, artist: a, dx: Math.cos(turn) * far * 1.15, dy: Math.sin(turn) * far, r: 2.4 + 6.5 * Math.sqrt(s.secs / most),
          phase: Math.random() * 7, key: Discover.keyOf(s) };
        stars.push(star); return star;
      });
    }
    ghosts = []; chosen.clear(); picked = null;
  }
  const at_ = (s, t) => ({ x: s.artist.x + s.dx + Math.sin(t / 1400 + s.phase) * 1.8, y: s.artist.y + s.dy + Math.cos(t / 1700 + s.phase) * 1.8 });
  const screenOf = p => ({ x: (p.x - cam.x) * cam.z + W / 2, y: (p.y - cam.y) * cam.z + H / 2 });
  const worldOf = p => ({ x: (p.x - W / 2) / cam.z + cam.x, y: (p.y - H / 2) / cam.z + cam.y });
  function fit() {
    if (!stars.length) return goal = { x: 0, y: 0, z: 1 };
    const xs = artists.flatMap(a => [a.x - a.r, a.x + a.r]), ys = artists.flatMap(a => [a.y - a.r - 24, a.y + a.r]);
    const l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
    const side = root.classList.contains('newopen') ? 340 : 0, z = Math.max(.15, Math.min(1.8, (W - side - 80) / (r - l), (H - 190) / (b - t)));
    goal = { x: (l + r) / 2 + side / 2 / z, y: (t + b) / 2 - 20 / z, z };
  }
  const flyTo = (p, z = Math.max(cam.z, 1.7)) => goal = { x: p.x, y: p.y, z };

  // ---- what's lit ----
  const week = () => [...Array(7).keys()].map(daysAgo), month = () => [...Array(30).keys()].map(daysAgo);
  let lit = () => true;
  function relight() {
    const days = filter === 'week' ? week() : filter === 'forgot' ? month() : null, q = tidy(found);
    const loved = new Set(myHearts.map(Discover.keyOf));
    lit = s => {
      if (q && !tidy(`${s.song.title} ${s.song.artist}`).includes(q)) return false;
      if (filter === 'week') return days.some(d => s.song.log?.[d]);
      if (filter === 'forgot') return s.song.plays >= 2 && !days.some(d => s.song.log?.[d]);
      if (filter === 'loved') return loved.has(s.key);
      return true;
    };
    const count = stars.filter(lit).length;
    note(!stars.length ? 'Nothing here yet. Songs you listen to for a little while appear as stars.'
      : !count ? { week: 'Nothing played this week yet.', loved: 'No hearted songs on the map yet.', forgot: 'No forgotten favourites. You’re keeping up with them.' }[filter] || 'No matches.' : '');
  }
  const note = text => $('mapnote').textContent = text;
  for (const [id, label] of [['all', 'Everything'], ['week', 'This week'], ['loved', 'Hearted'], ['forgot', 'Forgotten']]) {
    const b = button('', label, () => { filter = id; for (const x of $('mapfilter').children) x.setAttribute('aria-pressed', x === b); relight(); });
    b.setAttribute('aria-pressed', id === 'all'); $('mapfilter').append(b);
  }

  // ---- drawing ----
  let lastFrame = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - lastFrame < 22) return;
    lastFrame = t;
    if (goal) {
      cam.x += (goal.x - cam.x) * .14; cam.y += (goal.y - cam.y) * .14; cam.z += (goal.z - cam.z) * .14;
      if (Math.abs(goal.x - cam.x) + Math.abs(goal.y - cam.y) < .6 && Math.abs(goal.z - cam.z) < .005) goal = null;
    } else if (!down) { cam.x -= speed.x / cam.z; cam.y -= speed.y / cam.z; speed.x *= .9; speed.y *= .9; }
    g.clearRect(0, 0, W, H);
    // far-off dust slides slower than the stars, for depth
    for (const d of dust) {
      g.globalAlpha = d.a * (.7 + .3 * Math.sin(t / 900 + d.p)); g.fillStyle = '#fff';
      g.fillRect(((d.x - cam.x * d.depth) % W + W) % W, ((d.y - cam.y * d.depth) % H + H) % H, d.s, d.s);
    }
    const beat = window.waveHit && performance.now() - waveHit.at < 220 ? (1 - (performance.now() - waveHit.at) / 220) * waveHit.power : 0;
    const shown = replay ? replay.from + (performance.now() - replay.start) / replay.ms * (Date.now() - replay.from) : Infinity;
    if (replay && shown >= Date.now()) { replay = null; note(''); }
    else if (replay) note(new Date(shown).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
    const born = s => (s.song.first || 0) <= shown;
    for (const a of artists) {
      if (!a.stars.some(born)) continue;
      const p = screenOf(a), size = a.r * 3 * cam.z;
      if (p.x < -size || p.x > W + size || p.y < -size || p.y > H + size) continue;
      const on = a.stars.some(s => lit(s) && born(s));
      g.globalAlpha = on ? .42 : .08; g.drawImage(glow(a.colour), p.x - size / 2, p.y - size / 2, size, size);
      // constellation lines, brighter for the cluster you're pointing at
      g.globalAlpha = !on ? .05 : hover?.artist === a ? .85 : .28; g.strokeStyle = a.colour; g.lineWidth = 1;
      g.beginPath();
      a.stars.forEach((s, i) => {
        if (!i || !born(s)) return;
        let near = a.stars[0], best = Infinity;
        for (let j = 0; j < i; j++) { const d = (a.stars[j].dx - s.dx) ** 2 + (a.stars[j].dy - s.dy) ** 2; if (d < best) { best = d; near = a.stars[j]; } }
        const from = screenOf(at_(s, t)), to = screenOf(at_(near, t)); g.moveTo(from.x, from.y); g.lineTo(to.x, to.y);
      });
      g.stroke();
    }
    for (const s of stars) {
      if (!born(s)) continue;
      const p = screenOf(at_(s, t)); s.sx = p.x; s.sy = p.y;
      if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) continue;
      // stars swell as the pointer passes, and the playing one jumps with the drums
      const close = Math.max(0, 1 - Math.hypot(p.x - mouse.x, p.y - mouse.y) / 90), playing = s.key === playingKey;
      const appear = replay ? Math.max(0, 1 - (shown - s.song.first) / ((Date.now() - replay.from) / 14)) : 0;
      const r = s.r * Math.max(.55, Math.sqrt(cam.z)) * (1 + close * .7 + appear * 1.6 + (playing ? .4 + beat : 0));
      s.sr = r;
      g.globalAlpha = lit(s) ? 1 : .12;
      g.drawImage(glow(s.artist.colour), p.x - r * 3, p.y - r * 3, r * 6, r * 6);
      g.fillStyle = s.artist.colour; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, r * .45, 0, 7); g.fill();
      if (chosen.has(s) || picked === s || playing) {
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, r + 6, 0, 7); g.stroke();
        if (playing) for (let k = 0; k < 2; k++) {
          const wave = (t / 1100 + k / 2) % 1; g.globalAlpha = (1 - wave) * .6; g.beginPath(); g.arc(p.x, p.y, r + 6 + wave * 38, 0, 7); g.stroke();
        }
      }
      if (cam.z > 1.5 && lit(s)) { g.globalAlpha = .85; g.fillStyle = '#f6f1fb'; g.font = '12px system-ui'; g.textAlign = 'center'; g.fillText(s.song.title.slice(0, 30), p.x, p.y + r + 15); }
    }
    g.textAlign = 'center'; g.font = '700 14px system-ui';
    artists.forEach((a, i) => {
      if (!a.stars.some(born) || (cam.z < .7 && i > 14 && hover?.artist !== a)) return;
      const p = screenOf({ x: a.x, y: a.y - a.r }); a.sx = p.x; a.sy = p.y - 6;
      g.globalAlpha = a.stars.some(s => lit(s) && born(s)) ? 1 : .2; g.fillStyle = a.colour;
      g.fillText(byGenre ? `${a.name} · ${a.genre}` : a.name, p.x, p.y - 2);
    });
    // songs you haven't played yet: hollow, slowly circling the one they came from
    for (const [i, x] of ghosts.entries()) {
      const turn = i / ghosts.length * 6.283 + t / 9000, home = at_(x.home, t);
      const p = screenOf({ x: home.x + Math.cos(turn) * 74, y: home.y + Math.sin(turn) * 62 }), from = screenOf(home);
      const grow = Math.min(1, (t - x.born) / 500);
      x.sx = from.x + (p.x - from.x) * grow; x.sy = from.y + (p.y - from.y) * grow; x.sr = 8;
      g.setLineDash([3, 5]); g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.globalAlpha = .3; g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(x.sx, x.sy); g.stroke();
      g.globalAlpha = hover === x || picked === x ? 1 : .75; g.beginPath(); g.arc(x.sx, x.sy, hover === x ? 11 : 8, 0, 7); g.stroke(); g.setLineDash([]);
      g.globalAlpha = .9; g.fillStyle = '#fff'; g.font = '12px system-ui'; g.fillText(x.song.title.slice(0, 24), x.sx, x.sy + 23);
    }
    bursts = bursts.filter(b => t - b.at < 600);
    for (const b of bursts) {
      const age = (t - b.at) / 600, p = screenOf(b); g.globalAlpha = 1 - age; g.strokeStyle = b.colour; g.lineWidth = 3 * (1 - age) + .5;
      g.beginPath(); g.arc(p.x, p.y, 8 + age * 70, 0, 7); g.stroke();
    }
    if (lasso?.length > 1) {
      g.globalAlpha = 1; g.strokeStyle = '#fff'; g.fillStyle = '#ffffff14'; g.setLineDash([7, 6]); g.lineWidth = 2;
      g.beginPath(); lasso.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); g.fill(); g.stroke(); g.setLineDash([]);
    }
    g.globalAlpha = 1;
  }

  // ---- pointing at things ----
  function under(p) {
    let best = null, gap = Infinity;
    for (const x of [...ghosts, ...stars]) {
      if (x.sx === undefined) continue;
      const d = Math.hypot(x.sx - p.x, x.sy - p.y);
      if (d < Math.max(11, x.sr + 5) && d < gap) { best = x; gap = d; }
    }
    return best;
  }
  const nameAt = p => artists.find(a => a.sx !== undefined && Math.abs(a.sx - p.x) < a.name.length * 4.5 + 10 && Math.abs(a.sy - p.y) < 13);
  const point = e => ({ x: e.clientX, y: e.clientY });
  cv.addEventListener('pointerdown', e => {
    if (e.button) return;
    cv.setPointerCapture(e.pointerId); goal = null; speed = { x: 0, y: 0 };
    const p = point(e);
    if (lassoOn || e.shiftKey) { lasso = [p]; return; }
    down = { p, last: p, far: 0, artist: nameAt(p) };
  });
  cv.addEventListener('pointermove', e => {
    const p = point(e); mouse = p;
    if (lasso) return lasso.push(p);
    if (down) {
      const dx = p.x - down.last.x, dy = p.y - down.last.y; down.far += Math.abs(dx) + Math.abs(dy); down.last = p;
      if (down.artist) { down.artist.x += dx / cam.z; down.artist.y += dy / cam.z; }
      else { cam.x -= dx / cam.z; cam.y -= dy / cam.z; speed = { x: dx, y: dy }; }
      return;
    }
    hover = under(p);
    const a = !hover && nameAt(p), tip = $('maptip');
    cv.style.cursor = hover ? 'pointer' : a ? 'move' : lassoOn ? 'crosshair' : 'grab';
    tip.hidden = !hover;
    if (hover) {
      tip.textContent = `${hover.song.title} · ${hover.song.artist}` + (hover.home ? ' · new to you' : ` · ${hover.song.plays} ${hover.song.plays === 1 ? 'play' : 'plays'}`);
      tip.style.left = `${Math.min(W - tip.offsetWidth - 8, p.x + 14)}px`; tip.style.top = `${p.y + 16}px`;
    }
  });
  cv.addEventListener('pointerup', e => {
    const p = point(e);
    if (lasso) {
      const inside = s => lasso.reduce((odd, a, i) => { const b = lasso[(i + 1) % lasso.length];
        return (a.y > s.sy) !== (b.y > s.sy) && s.sx < (b.x - a.x) * (s.sy - a.y) / (b.y - a.y) + a.x ? !odd : odd; }, false);
      chosen = new Set(stars.filter(s => s.sx !== undefined && lit(s) && inside(s)));
      lasso = null; setLasso(false);
      return chosen.size ? mixCard([...chosen].map(s => s.song), `${chosen.size} ${chosen.size === 1 ? 'song' : 'songs'} circled`) : closeCard();
    }
    const was = down; down = null;
    if (!was) return;
    if (was.artist && was.far > 4) { if (!byGenre) { moved[was.artist.key] = [was.artist.x, was.artist.y]; localStorage.mapPos = JSON.stringify(moved); } return; }
    if (was.far > 6) return;
    const hit = under(p);
    if (hit) return hit.home ? ghostCard(hit) : songCard(hit);
    if (was.artist) return artistCard(was.artist);
    closeCard();
  });
  cv.addEventListener('pointerleave', () => { mouse = { x: -999, y: -999 }; hover = null; $('maptip').hidden = true; });
  cv.addEventListener('dblclick', e => {
    const hit = under(point(e));
    if (hit && !hit.home) return playStar(hit);
    if (!hit) { const w = worldOf(point(e)); flyTo(w, Math.min(3.5, cam.z * 1.8)); }
  });
  root.addEventListener('wheel', e => {
    if (e.target !== cv) return;
    e.preventDefault(); goal = null;
    const p = point(e), before = worldOf(p);
    cam.z = Math.max(.15, Math.min(4, cam.z * Math.exp(-e.deltaY * .0014)));
    const after = worldOf(p); cam.x += before.x - after.x; cam.y += before.y - after.y;
  }, { passive: false });
  root.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); });

  // ---- the little card ----
  function card(title, sub, ...actions) {
    const box = $('mapcard'); box.textContent = ''; box.hidden = false;
    const x = button('shut', '×', closeCard); x.setAttribute('aria-label', 'Close');
    box.append(x, node('b', '', title), node('small', '', sub));
    const row = node('div', 'acts'); for (const [label, fn] of actions) row.append(button('', label, fn)); box.append(row);
  }
  function closeCard() { $('mapcard').hidden = true; picked = null; chosen.clear(); }
  function playStar(s) {
    bursts.push({ ...at_(s, performance.now()), colour: s.artist.colour, at: performance.now() });
    playStat(s.song);
  }
  function songCard(s) {
    picked = s; chosen.clear();
    const mins = Math.max(1, Math.round(s.song.secs / 60));
    card(s.song.title, `${s.song.artist} · ${s.song.plays} ${s.song.plays === 1 ? 'play' : 'plays'} · ${mins} min`,
      ['Play', () => playStar(s)], ['Heart', async () => { const x = await findSong(s.song); if (x) Discover.love(x); }],
      ['Find more like this', () => orbit(s)]);
  }
  function artistCard(a) {
    picked = null; chosen = new Set(a.stars);
    card(a.name, `${a.songs.length} ${a.songs.length === 1 ? 'song' : 'songs'} · ${Math.max(1, Math.round(a.secs / 60))} min`,
      ['Play them', () => playMix(a.songs)], ['Shuffle them', () => playMix(a.songs, true)], ['Find more like this', () => orbit(a.stars[0])]);
  }
  function mixCard(songs, title) {
    card(title, 'Up to 25 play, all from one service.', ['Play this mix', () => playMix(songs)], ['Shuffle it', () => playMix(songs, true)]);
  }
  async function orbit(star) {
    flyTo(at_(star, performance.now()), Math.max(1.3, cam.z));
    note(`Looking for songs like ${star.song.title}…`);
    try {
      const songs = await Discover.like(star.song, 7);
      ghosts = songs.map(song => ({ song, home: star, born: performance.now() }));
      note(songs.length ? 'Hollow stars are new to you. Click one to try it.' : 'Nothing new found for that one.');
    } catch (e) { note(e.message); }
  }
  function ghostCard(x) {
    picked = x; chosen.clear();
    card(x.song.title, `${x.song.artist} · because of ${x.home.song.title}`, ['Play', () => Discover.play(x.song)], ['Heart', () => Discover.love(x.song)],
      ['Not for me', () => { Discover.never(x.song); ghosts = ghosts.filter(y => y !== x); closeCard(); }]);
  }

  // ---- the "New for you" side ----
  let side = 'songs', turn = 0;
  const songRow = (x, after) => {
    const row = node('div', 'found'), words = button('words', '', () => Discover.play(x));
    words.append(node('b', '', x.title), node('small', '', x.artist));
    const love = button('icon', '♡', () => { Discover.love(x); love.textContent = '♥'; }); love.setAttribute('aria-label', `Heart ${x.title}`);
    const no = button('icon', '×', () => { Discover.never(x); row.remove(); after?.(); }); no.setAttribute('aria-label', `Not for me: ${x.title}`);
    row.append(cover(x.art, x.title, ''), words, love, no); return row;
  };
  async function drawNew(again) {
    const box = $('mapnew'), mine = ++turn, tabs = node('div', 'chips');
    for (const [id, label] of [['songs', 'Songs'], ['genres', 'Genres']]) {
      const b = button('', label, () => { side = id; drawNew(); }); b.setAttribute('aria-pressed', side === id); tabs.append(b);
    }
    const shut = button('shut', '×', () => { root.classList.remove('newopen'); fit(); }); shut.setAttribute('aria-label', 'Hide New for you');
    const body = node('div', 'list'), say_ = text => body.append(node('p', '', text));
    box.textContent = ''; box.append(shut, node('h3', '', 'New for you'), tabs, body);
    if (side === 'songs') {
      if (!Object.keys(stats).length) return say_('Play a few songs first, then I’ll have something to go on.');
      say_('Looking for songs you haven’t heard…');
      try {
        const groups = await Discover.forYou(again);
        if (mine !== turn) return;
        body.textContent = '';
        for (const grp of groups) if (grp.songs.length) body.append(node('h4', '', `Because you play ${grp.seed.title}`), ...grp.songs.map(x => songRow(x)));
        const all = groups.flatMap(x => x.songs);
        if (all.length) body.prepend(button('mapgo', 'Play all of these', async () => {
          say('Lining them up…');
          const ids = all.filter(x => x.id);
          if (ids.length) { choose('youtube'); playList(ids, 0); }
        }));
        body.append(button('mapgo quiet', 'Show me different ones', () => drawNew(true)));
      } catch (e) { if (mine === turn) { body.textContent = ''; say_(e.message); body.append(button('mapgo quiet', 'Try again', () => drawNew(true))); } }
      return;
    }
    const lists = Discover.genreList(), out = node('div');
    const chips = (title, names) => {
      if (!names.length) return;
      const row = node('div', 'chips wrap');
      for (const name of names) {
        const b = button('', name, async () => {
          for (const c of body.querySelectorAll('.wrap button')) c.setAttribute('aria-pressed', c === b);
          out.textContent = ''; out.append(node('p', '', `Getting what’s big in ${name}…`));
          try {
            const songs = await Discover.chart(name);
            if (mine !== turn || b.getAttribute('aria-pressed') !== 'true') return;
            out.textContent = ''; out.append(node('h4', '', `Big in ${name} right now`), ...songs.map(x => songRow(x)));
            out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          } catch (e) { out.textContent = ''; out.append(node('p', '', e.message)); }
        });
        row.append(b);
      }
      body.append(node('h4', '', title), row);
    };
    if (!lists.yours.length) say_('Still working out your genres. Leave the map open for a minute and check back.');
    chips('You already play', lists.yours);
    chips('Close to your taste', lists.next);
    chips('Something different', lists.rest);
    body.append(out);
  }
  $('mapopen').onclick = () => { root.classList.add('newopen'); drawNew(); fit(); };

  // ---- the buttons ----
  const setLasso = on => { lassoOn = on; $('maplasso').setAttribute('aria-pressed', on); cv.style.cursor = on ? 'crosshair' : 'grab'; if (on) note('Draw a loop round the stars you want.'); else note(''); };
  $('maplasso').onclick = () => setLasso(!lassoOn);
  $('mapsurprise').onclick = () => {
    const recent = month(), pool = stars.filter(lit), old = pool.filter(s => !recent.slice(0, 7).some(d => s.song.log?.[d]));
    const from = old.length ? old : pool;
    if (!from.length) return;
    const s = from[Math.random() * from.length | 0];
    flyTo(at_(s, performance.now()), 2.2); songCard(s); playStar(s);
  };
  $('mapreplay').onclick = () => {
    const firsts = stars.map(s => s.song.first).filter(Boolean);
    if (!firsts.length) return;
    closeCard(); ghosts = []; fit();
    replay = { from: Math.min(...firsts) - 1, start: performance.now(), ms: 12000 };
  };
  const colourLabel = () => $('mapcolour').textContent = byGenre ? 'Group by artist' : 'Group by genre';
  $('mapcolour').onclick = () => { byGenre = !byGenre; localStorage.mapColour = byGenre ? 'genre' : 'artist'; colourLabel(); closeCard(); build(); relight(); fit(); };
  $('maphome').onclick = () => { moved = {}; delete localStorage.mapPos; build(); relight(); fit(); };
  $('mapfind').oninput = () => { found = $('mapfind').value.trim(); relight(); };
  $('mapfind').onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Enter') { const hit = stars.find(lit); if (hit) { flyTo(at_(hit, performance.now()), 2.2); songCard(hit); } }
    if (e.key === 'Escape') { $('mapfind').value = ''; found = ''; relight(); cv.focus(); }
  };
  $('mapx').onclick = () => shut();
  root.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { if (!$('mapcard').hidden) closeCard(); else if (lassoOn) setLasso(false); else shut(); }
    const step = 60 / cam.z, pan = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (pan && e.target === cv) { goal = null; cam.x += pan[0]; cam.y += pan[1]; }
  });

  function size() {
    const d = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    dust = [...Array(260)].map(() => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + .5, a: Math.random() * .4 + .08, p: Math.random() * 7, depth: Math.random() * .25 + .03 }));
  }
  let watch = 0, learn = 0, away = false;
  function open() {
    if (!root.hidden) return;
    root.hidden = false; away = true; desk.fullscreen?.(true);
    size(); moved = load('mapPos', {}); found = ''; $('mapfind').value = ''; build(); relight();
    fit(); cam = { x: goal.x, y: goal.y, z: goal.z * .55 };
    if (W > 1000) { root.classList.add('newopen'); drawNew(); fit(); }
    raf = requestAnimationFrame(frame); cv.focus();
    watch = setInterval(() => {
      const key = $('art').classList.contains('playing') ? Discover.keyOf({ title: $('name').textContent, artist: $('by').textContent }) : '';
      if (key === playingKey) return;
      playingKey = key;
      const s = stars.find(x => x.key === key);
      if (s) bursts.push({ ...at_(s, performance.now()), colour: s.artist.colour, at: performance.now() });
    }, 700);
    learn = setInterval(() => Discover.learnGenre(), 3500);
  }
  function shut() {
    root.hidden = true; cancelAnimationFrame(raf); clearInterval(watch); clearInterval(learn); playingKey = ''; closeCard(); setLasso(false); replay = null;
    if (away && $('full').hidden) desk.fullscreen?.(false);
    away = false;
  }
  addEventListener('resize', () => { if (!root.hidden) { size(); fit(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden && !root.contains(e.target)) shut(); });
  desk.onAction(a => { if (a === 'game' && !root.hidden) shut(); });
  window.musicMap = open;
  colourLabel();

  const icon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="17" r="2.5"/><circle cx="12" cy="6" r="3"/><circle cx="19" cy="14" r="2"/><path d="M7.200 14.800L10.600 8.600M14.200 8L18 12.400"/></svg>';
  const row = make('div', 'mi'), btn = make('button');
  btn.type = 'button'; btn.id = 'mapbtn'; btn.title = 'Music map'; btn.setAttribute('aria-label', 'Music map'); btn.innerHTML = icon;
  row.append(btn, make('span', '', 'Music map')); row.onclick = () => { shutMore(); open(); }; moreMenu.append(row);
  const hubButton = button('', 'Map', open); hubButton.id = 'maphub'; $('hubtabs').append(hubButton);

  document.head.insertAdjacentHTML('beforeend', `<style>
#starmap{position:fixed;inset:0;z-index:45;color:#f6f1fb;background:radial-gradient(ellipse at 50% 40%,#231541,#0a0612 75%);font-size:14px;user-select:none}
#starmap[hidden],#starmap [hidden]{display:none!important}
#starmap canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none;outline:none}
#starmap header{position:absolute;left:28px;top:20px;display:flex;flex-wrap:wrap;gap:14px;align-items:center;max-width:calc(100% - 460px);pointer-events:none}
#starmap header>*{pointer-events:auto}
#starmap h2{margin:0;font-size:24px}
#starmap button{font:inherit;color:inherit;background:#ffffff12;border:1px solid #ffffff20;border-radius:20px;padding:7px 14px;cursor:pointer;width:auto;height:auto}
#starmap button:hover{border-color:var(--a);background:#ffffff1f}
#starmap button:focus-visible,#starmap input:focus-visible{outline:2px solid var(--b)}
#starmap button[aria-pressed=true],#starmap button.mapgo:not(.quiet){background:var(--a);border-color:var(--a);color:#fff;font-weight:700}
#starmap .chips{display:flex;gap:8px}#starmap .chips.wrap{flex-wrap:wrap}
#mapfind{width:220px;padding:8px 14px;border-radius:20px}
#starmap .tools{position:absolute;left:28px;bottom:26px;display:flex;flex-wrap:wrap;gap:8px}
#mapx{position:absolute;right:20px;top:18px;width:38px!important;height:38px!important;padding:0!important;font-size:22px!important;z-index:2}
#mapopen{position:absolute;right:70px;top:20px}#starmap.newopen #mapopen{display:none}
#mapnew{position:absolute;right:16px;top:68px;bottom:16px;width:320px;display:none;flex-direction:column;gap:10px;padding:16px;border-radius:18px;background:#160e22ee;border:1px solid var(--a);box-shadow:0 0 28px color-mix(in srgb,var(--a) 35%,transparent)}
#starmap.newopen #mapnew{display:flex}
#mapnew h3{margin:0;font-size:17px}#mapnew h4{margin:14px 0 6px;font-size:13px;color:var(--b)}#mapnew p{opacity:.75;margin:10px 0}
#mapnew .list{overflow-y:auto;flex:1;min-height:0;padding-right:4px}
#starmap .shut{position:absolute;right:10px;top:10px;padding:0 9px;background:none;border:0;font-size:20px}
#mapnew .found{display:flex;align-items:center;gap:8px;padding:4px 0}
#mapnew .found>:first-child{width:36px;height:36px;flex:none;border-radius:8px;background-size:cover;display:grid;place-items:center;background-color:#ffffff14;font-style:normal;font-weight:700;overflow:hidden}
#starmap .found .words{flex:1;min-width:0;text-align:left;background:none;border:0;border-radius:8px;padding:2px 4px;display:grid}
#mapnew .words>*{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#mapnew .words small{opacity:.7}
#starmap .found .icon{padding:3px 8px;background:none;border:0}
#starmap .mapgo{display:block;width:100%;margin-top:8px}
#mapcard{position:absolute;left:50%;bottom:78px;translate:-50% 0;min-width:300px;max-width:min(460px,90vw);padding:14px 40px 14px 18px;border-radius:18px;background:#1b1228f5;border:1px solid var(--a);box-shadow:0 0 26px color-mix(in srgb,var(--a) 45%,transparent);display:grid;gap:4px}
#mapcard b{font-size:16px}#mapcard small{opacity:.75}#mapcard .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
#maptip{position:absolute;pointer-events:none;padding:5px 10px;border-radius:10px;background:#000c;font-size:12px;white-space:nowrap}
#mapnote{position:absolute;left:28px;bottom:70px;margin:0;opacity:.85;pointer-events:none}</style>`);
})();
