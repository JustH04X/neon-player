// Search history, spinning vinyl, playlist mover and the Smart DJ
const stored = (key, empty) => { try { return JSON.parse(localStorage[key]) || empty; } catch (e) { return empty; } };
const node = (tag, cls, text) => make(tag, cls, text);
const button = (cls, text, fn) => { const b = node('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
const tidy = s => (s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[([](official|lyrics?|audio|video|visuali[sz]er|remaster|feat\.?|ft\.?|with )[^)\]]*[)\]]/g, '')
  .replace(/\s(feat|ft)\.? .*$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const songKey = x => `${tidy(x.title)}|${tidy((x.artist || '').split(/,| & /)[0])}`;
const sourceOf = x => x.src === 'youtube' ? 'youtube' : 'apple';
const nowSong = async () => onYT() ? list[at] : (await desk.music('now')).item;
const panel = cls => {
  request++; front = false; drawPins(); $('grid').textContent = ''; $('grid').classList.remove('recent'); $('head').textContent = '';
  const el = node('div', `sec ${cls}`); $('grid').append(el); return el;
};
const openPanel = () => { showLibrary(); $('settings').hidden = true; stopRecording(); mini(false); };

// ---- Search history: remembered when you press Enter or pick a result ----
let searches = stored('searches', []);
$('q').closest('.find').insertAdjacentHTML('beforeend', '<div id="past" hidden></div>');
const remember = () => {
  const q = $('q').value.trim();
  if (q.length < 2 || /^https?:/i.test(q)) return;
  searches = [{ q, tab }, ...searches.filter(s => s.q.toLowerCase() !== q.toLowerCase() || s.tab !== tab)].slice(0, 10);
  localStorage.searches = JSON.stringify(searches);
};
function drawPast() {
  const past = $('past');
  past.textContent = '';
  past.hidden = !searches.length || !!$('q').value.trim();
  if (past.hidden) return;
  searches.forEach((s, i) => {
    const chip = node('span', 'chip');
    const gone = button('gone', '×', () => { searches.splice(i, 1); localStorage.searches = JSON.stringify(searches); drawPast(); });
    gone.setAttribute('aria-label', `Forget ${s.q}`);
    chip.append(button('', s.tab === 'youtube' ? `${s.q} · YT` : s.q, () => {
      choose(s.tab); $('q').value = s.q; past.hidden = true; remember(); $('q').onkeydown({ key: 'Enter' });
    }), gone);
    past.append(chip);
  });
  past.append(button('wipe', 'Clear all', () => { searches = []; localStorage.removeItem('searches'); drawPast(); }));
}
// pressing inside the list must not take the focus away from the search box
$('past').onmousedown = e => e.preventDefault();
$('q').addEventListener('focus', drawPast);
$('q').addEventListener('click', drawPast);
$('q').addEventListener('input', drawPast);
$('q').addEventListener('blur', () => setTimeout(() => $('past').hidden = true, 150));
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') { remember(); $('past').hidden = true; } });
$('grid').addEventListener('click', e => { if (e.target.closest('.c')) remember(); }, true);

// ---- Spinning vinyl ----
$('looks').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="vinyl"> Spinning vinyl cover</label>');
$('vinyl').checked = localStorage.vinyl !== 'off';
const showVinyl = () => document.body.classList.toggle('vinyl', $('vinyl').checked);
$('vinyl').onchange = e => { localStorage.vinyl = e.target.checked ? 'on' : 'off'; showVinyl(); };
showVinyl();

// ---- Finding a song on the other service by its name ----
async function matchSong(x, to) {
  const q = `${tidy(x.title)} ${tidy((x.artist || '').split(/,| & /)[0])}`;
  const r = to === 'youtube' ? await desk.youtube(q) : await desk.music('search', q);
  if (r.error) throw new Error(r.error);
  const title = tidy(x.title), artist = tidy(x.artist);
  const sameArtist = a => { const b = tidy(a); return !!b && !!artist && (artist.includes(b) || b.includes(artist) || artist.split(' ')[0] === b.split(' ')[0]); };
  const songs = (r.items || []).filter(s => !s.kind || s.kind === 'song');
  return songs.find(s => tidy(s.title) === title && sameArtist(s.artist))
    // video titles often read "Artist - Song"
    || songs.find(s => sameArtist(s.artist) ? title.includes(tidy(s.title)) || tidy(s.title).includes(title)
      : title.includes(tidy(s.title)) && title.includes(tidy(s.artist)) && !!tidy(s.title)) || null;
}

// ---- Playlist mover: YT Music into an Apple Music playlist ----
function mover() {
  openPanel();
  const page = panel('mover');
  const status = node('p', '', 'Copies songs from YT Music into a new Apple Music playlist. Songs are matched by name, so you check them before anything is saved.');
  const link = node('input', 'field'), results = node('div');
  link.placeholder = 'Paste a YT Music playlist link (public or unlisted)';
  link.setAttribute('aria-label', 'YT Music playlist link');
  const queue = onYT() ? list : [];
  const run = async songs => {
    if (!songs.length) return status.textContent = 'No songs to move.';
    results.textContent = '';
    const found = [], missed = [];
    for (let i = 0; i < songs.length; i += 4) {
      if (!page.isConnected) return;
      status.textContent = `Matching ${Math.min(i + 4, songs.length)} of ${songs.length}…`;
      const part = songs.slice(i, i + 4);
      let hits;
      try { hits = await Promise.all(part.map(s => matchSong(s, 'apple'))); }
      catch (e) { return status.textContent = e.message; }
      part.forEach((s, n) => hits[n] ? found.push({ from: s, to: hits[n], keep: true }) : missed.push(s));
    }
    status.textContent = `Found ${found.length} of ${songs.length}. Untick any that are wrong.`;
    const name = node('input', 'field');
    name.value = 'From YT Music'; name.setAttribute('aria-label', 'Playlist name');
    const save = button('go2', 'Create Apple Music playlist', async () => {
      const ids = found.filter(f => f.keep).map(f => f.to.id);
      if (!ids.length || !name.value.trim()) return say('Tick some songs and give it a name.');
      save.disabled = true;
      const r = await desk.music('makelist', { name: name.value.trim(), ids });
      if (r.error) { save.disabled = false; return say(r.error); }
      seen.clear(); loading = null; loadLibrary();
      status.textContent = `Done. “${name.value.trim()}” has ${ids.length} songs. Apple can take a minute to show it.`;
      results.textContent = '';
    });
    if (found.length) results.append(name, save);
    for (const f of found) {
      const row = node('label', 'pick'), box = node('input'), words = node('span', 'words');
      box.type = 'checkbox'; box.checked = true; box.onchange = () => f.keep = box.checked;
      words.append(node('b', '', f.to.title), node('small', '', `${f.to.artist} ← ${f.from.title}`));
      row.append(box, cover(f.to.art, f.to.title, ''), words); results.append(row);
    }
    if (missed.length) results.append(node('h2', '', 'Couldn’t find'), ...missed.map(s => node('small', 'miss', `${s.title} – ${s.artist}`)));
  };
  const fromLink = button('go2', 'Read the link', async () => {
    let id = '';
    try { id = new URL(link.value.trim()).searchParams.get('list') || ''; } catch (e) {}
    if (!id) return status.textContent = 'That isn’t a playlist link. It should contain “list=”.';
    status.textContent = 'Reading the playlist…';
    const r = await desk.ytplaylist(id);
    if (r.error || !r.items.length) return status.textContent = r.error || 'That playlist is empty or private.';
    run(r.items);
  });
  page.append(node('h2', '', 'Playlist mover'), status, link, fromLink);
  if (queue.length > 1) page.append(button('go2', `Use what’s queued in YT Music (${queue.length} songs)`, () => run([...queue])));
  page.append(results);
}
$('tools').append(button('btn', 'Playlist mover', mover));

// ---- Smart DJ ----
const MOODS = [['chill', 'Chill', 'Late nights, slow cruising', '#3f8fc0', '#27297a'], ['drive', 'Drive', 'Built for the road', '#b455a8', '#601b76'],
  ['hype', 'Hype', 'Loud. Turn it up.', '#d9624a', '#9c1a4e']].map(([id, name, about, c, d]) => ({ id, name, about, c, d, seeds: [], volume: '', theme: '', talk: 3 }));
let moods = stored('djMoods', MOODS);
const saveMoods = () => localStorage.djMoods = JSON.stringify(moods);
for (const m of moods) { m.banned = m.banned || []; m.score = m.score || {}; }
let dj = null, editing = null;
const moodSource = m => m.seeds[0] ? sourceOf(m.seeds[0]) : null;

function addSeed(m, x, type) {
  if (moodSource(m) && moodSource(m) !== sourceOf(x)) return say(`${m.name} uses ${moodSource(m) === 'youtube' ? 'YT Music' : 'Apple Music'}. A mix can’t blend the two.`);
  if (m.seeds.some(s => s.type === type && s.id === x.id)) return say(`Already in ${m.name}`);
  m.seeds.push({ type, id: x.id, title: x.title, artist: x.artist || '', art: x.art || '', src: x.src });
  m.banned = m.banned.filter(k => k !== songKey(x)); delete m.score[songKey(x)];
  saveMoods(); say(`Added to ${m.name}`);
  if (editing === m.id && $('grid').querySelector('.dj')) edit(m);
}

// Everything a mood can play comes from what you gave it, or what's similar to that
async function gather(m) {
  const source = moodSource(m), pool = new Map();
  const add = (x, reason, kind) => {
    const k = songKey(x);
    if (!x.id || m.banned.includes(k) || pool.has(k)) return;
    pool.set(k, { ...x, src: source === 'youtube' ? 'youtube' : undefined, reason, kind, k });
  };
  const some = (a, n) => [...a].sort(() => Math.random() - .5).slice(0, n);
  const starts = [];
  for (const s of m.seeds) {
    if (s.type === 'song') { add(s, 'one of your picks', 'known'); starts.push(s); }
    else if (s.type === 'artist') {
      const r = source === 'youtube' ? await desk.youtube(s.title) : await desk.music('artist', s.id);
      const songs = (r.items || r.songs || []).filter(x => source !== 'youtube' || tidy(x.artist).includes(tidy(s.title)));
      some(songs, 12).forEach(x => add(x, `by ${s.title}`, 'known')); starts.push(...some(songs, 1));
    } else {
      const r = s.src === 'youtube' ? await desk.ytplaylist(s.id) : await desk.music('tracks', { id: s.id, kind: s.type });
      some(r.items || [], 40).forEach(x => add(x, `from ${s.title}`, 'known')); starts.push(...some(r.items || [], 2));
    }
  }
  for (const s of some(starts, 4)) {
    const r = source === 'youtube' ? await desk.ytradio(s.id) : await desk.music('similar', s.id);
    (r.items || []).slice(0, 15).forEach(x => add(x, `similar to ${s.title}`, 'new'));
  }
  // your own favourites, but only ones that belong: your picks, their artists, or suggested above
  const artists = new Set([...pool.values()].filter(x => x.kind === 'known').map(x => tidy(x.artist)));
  const hour = new Date().getHours();
  for (const s of Object.values(stats)) {
    if (!s.plays || !s.id || (s.src || 'apple') !== source) continue;
    const k = songKey(s), hit = pool.get(k);
    const why = s.hrs?.[hour] >= 60 ? `you play this around ${String(hour).padStart(2, '0')}:00` : 'one of your favourites';
    if (hit) Object.assign(hit, { kind: 'known', reason: why });
    else if (artists.has(tidy(s.artist))) add(s, why, 'known');
  }
  return [...pool.values()];
}
function pick(n) {
  const m = dj.mood, chosen = [], share = (+localStorage.djNew || 40) / 100;
  let last_ = dj.queue.at(-1);
  while (chosen.length < n) {
    const free = dj.pool.filter(x => !dj.used.has(x.k) && !m.banned.includes(x.k));
    if (!free.length) break;
    const want_ = Math.random() < share ? 'new' : 'known';
    let from = free.filter(x => x.kind === want_);
    if (!from.length) from = free;
    const spread = from.filter(x => tidy(x.artist) !== tidy(last_?.artist));
    if (spread.length) from = spread;
    // liked ones come up more, skipped ones less
    const weight = x => Math.max(.2, 1 + (m.score[x.k] || 0));
    let r = Math.random() * from.reduce((t, x) => t + weight(x), 0);
    const x = from.find(o => (r -= weight(o)) <= 0) || from[0];
    dj.used.add(x.k); chosen.push(x); last_ = x;
  }
  return chosen;
}

async function startMood(m) {
  if (!m.seeds.length) return edit(m);
  stopDJ(true);
  say(`DJ is building your ${m.name} mix…`);
  const run = dj = { mood: m, queue: [], used: new Set(), pool: [], at: -1, since: 0, songs: 0, building: true };
  renderDJ();
  let pool = [];
  try { pool = await gather(m); } catch (e) { console.log(e); }
  if (dj !== run) return;
  run.pool = pool;
  run.queue = pick(10);
  if (!run.queue.length) { dj = null; renderDJ(); return say('Couldn’t find songs for this mood. Add a few more.'); }
  if (m.volume !== '') { $('vol').value = m.volume; $('vol').dispatchEvent(new Event('input')); }
  if (m.theme) theme(m.theme);
  if (moodSource(m) === 'youtube') { shuffled = false; loopMode = 0; playList([...run.queue], 0); }
  else {
    if ($('rep').classList.contains('on')) { await desk.music('repeat'); if ($('rep').classList.contains('on')) await desk.music('repeat'); }
    const r = await desk.music('play', { songs: run.queue.map(x => x.id), shuffle: false });
    if (dj !== run) return;
    if (r && r.error) { dj = null; renderDJ(); return say(r.error); }
    if (onYT()) leaveYouTube();
    pending = null;
  }
  run.building = false; run.started = Date.now();
  $('tname').parentElement.dataset.dj = `DJ · ${m.name}`;
  if (m.talk) speak(`${m.name} mix. Starting with ${run.queue[0].title}, by ${run.queue[0].artist}.`);
  renderDJ();
}
function stopDJ(quiet) {
  if (!dj) return;
  dj = null; hush(); delete $('tname').parentElement.dataset.dj;
  if (!quiet) { say('DJ stopped'); renderDJ(); }
}

// Watches what's playing: moves along the list, tops it up, learns from skips
setInterval(async () => {
  const run = dj;
  if (!run || run.building || run.busy) return;
  run.busy = true;
  try {
    const x = await nowSong();
    if (dj !== run || !x) return;
    const i = run.queue.findIndex(q => q.id === x.id || q.k === songKey(x));
    if (i < 0) {
      // something else has been playing for a while, so you've taken over
      if (Date.now() - run.started > 15000 && ++run.strays > 3) stopDJ();
      return;
    }
    run.strays = 0;
    if (i !== run.at) {
      const left = run.queue[run.at];
      // skipped in the first half minute: play it less, and twice means never in this mood
      if (left && i > run.at && Date.now() - run.since < 30000) {
        const m = run.mood;
        m.score[left.k] = (m.score[left.k] || 0) - .5;
        if (m.score[left.k] <= -1) m.banned.push(left.k);
        saveMoods();
      }
      run.at = i; run.since = Date.now();
      if (i && run.mood.talk && ++run.songs % run.mood.talk === 0) speak(line(run.queue[i - 1], run.queue[i]));
      if (run.queue.length - i < 4) await topUp(run);
      if ($('grid').querySelector('.dj.home')) renderDJ();
    }
  } finally { run.busy = false; }
}, 1500);
async function topUp(run) {
  let more = pick(6);
  if (more.length < 3) {
    // run out: look again from your starting songs
    run.pool = await gather(run.mood); run.used = new Set(run.queue.slice(-15).map(x => x.k));
    more = pick(6);
  }
  if (!more.length || dj !== run) return;
  run.queue.push(...more);
  if (moodSource(run.mood) === 'youtube') list = [...list, ...more];
  else await desk.music('append', more.map(x => x.id));
}
async function notThis(x) {
  const run = dj, m = run.mood, i = run.queue.indexOf(x);
  if (!m.banned.includes(x.k)) m.banned.push(x.k);
  saveMoods();
  if (i === run.at) $('next').click();
  else {
    run.queue.splice(i, 1);
    if (moodSource(m) === 'youtube') list = list.filter((s, n) => n <= at || s.id !== x.id);
    else {
      const r = await desk.music('queue'), n = (r.items || []).findIndex(s => s.id === x.id);
      if (n >= 0) await desk.music('ctx', { act: 'remove', id: x.id, kind: 'song', index: n });
    }
  }
  say(`Won’t play that in ${m.name} again`); renderDJ();
}

// The DJ's voice is the one built into Windows; the music dips while it talks
let talking = null;
function hush() { clearTimeout(talking); talking = null; duck = 1; window.speechSynthesis?.cancel(); }
function speak(text) {
  if (!window.speechSynthesis || localStorage.djVoice === 'off') return;
  hush();
  const words = new SpeechSynthesisUtterance(text), voices = speechSynthesis.getVoices();
  words.voice = voices.find(v => v.lang === 'en-GB') || voices.find(v => v.lang.startsWith('en')) || null;
  words.volume = Math.min(1, .35 + $('vol').value / 100);
  words.onend = words.onerror = () => { if (talking === mine) hush(); };
  duck = .25;
  const mine = talking = setTimeout(hush, 14000);
  setTimeout(() => { if (talking === mine) speechSynthesis.speak(words); }, 500);
}
function line(before, next) {
  const any = a => a[Math.floor(Math.random() * a.length)];
  const why = /favourite/.test(next.reason) ? ', one of your favourites' : /around/.test(next.reason) ? ', one you usually play about now' : '';
  if (next.kind === 'new') return any([`New one for you, from ${next.artist}. This is ${next.title}.`, `Something fresh. ${next.title}, by ${next.artist}.`, `That was ${before.title}. Let's try ${next.title}, by ${next.artist}.`]);
  return any([`That was ${before.title}. Up next, ${next.title} by ${next.artist}${why}.`, `Here's ${next.title}, by ${next.artist}${why}.`, `Keeping it going with ${next.artist}. This is ${next.title}${why}.`]);
}

// ---- The DJ tab ----
function renderDJ() {
  if (!$('grid').querySelector('.dj')) return;
  const keep = $('grid').scrollTop;
  showDJ(); $('grid').scrollTop = keep;
}
function showDJ() {
  editing = null;
  const page = panel('dj home');
  if (dj) {
    const air = node('div', 'air'), words = node('div', 'words'), wave = node('i', 'wave');
    for (let i = 0; i < 8; i++) wave.append(node('u'));
    words.append(node('small', '', dj.building ? 'GETTING READY' : 'DJ ON AIR'), node('b', '', `${dj.mood.name} mix`));
    const voice = button('', localStorage.djVoice === 'off' ? 'Voice: off' : 'Voice: on', () => {
      localStorage.djVoice = localStorage.djVoice === 'off' ? 'on' : 'off'; hush(); renderDJ();
    });
    air.append(wave, words, voice, button('', 'Stop', () => stopDJ()));
    page.append(air);
  }
  page.append(node('h2', '', 'Pick a mood'));
  const cards = node('div', 'moods');
  for (const m of moods) {
    const card = node('div', `mood${dj?.mood === m ? ' on' : ''}`);
    card.style.setProperty('--c', m.c); card.style.setProperty('--d', m.d);
    card.append(button('start', '', () => startMood(m)), button('edit', 'Edit', () => edit(m)), node('b', '', m.name),
      node('span', '', m.seeds.length ? m.about || `${m.seeds.length} starting ${m.seeds.length === 1 ? 'pick' : 'picks'}` : 'Add songs to begin'));
    card.firstChild.setAttribute('aria-label', `Play ${m.name}`);
    cards.append(card);
  }
  cards.append(button('mood new', '+ New mood', () => {
    const m = { id: `m${Date.now()}`, name: 'My mood', about: '', c: '#6b58a8', d: '#2a1c55', seeds: [], volume: '', theme: '', talk: 3, banned: [], score: {} };
    moods.push(m); saveMoods(); moodKeys(); edit(m);
  }));
  page.append(cards);
  if (dj && !dj.building) {
    page.append(node('h2', '', 'Coming up'));
    for (const x of dj.queue.slice(Math.max(0, dj.at), Math.max(0, dj.at) + 6)) {
      const row = node('div', 'pick'), words = node('span', 'words');
      words.append(node('b', '', x.title), node('small', '', `${x.artist} · ${dj.queue.indexOf(x) === dj.at ? 'playing now' : x.reason}`));
      row.append(cover(x.art, x.title, ''), words, button('no', 'Not this mood', () => notThis(x)));
      page.append(row);
    }
  }
  const mix = node('label', 'mix'), slide = node('input');
  slide.type = 'range'; slide.min = 1; slide.max = 90; slide.value = localStorage.djNew || 40;
  slide.setAttribute('aria-label', 'Favourites or new finds');
  slide.oninput = () => localStorage.djNew = slide.value;
  mix.append(node('span', '', 'Favourites'), slide, node('span', '', 'New finds'));
  page.append(mix, node('small', 'hint', 'Right-click any song, artist, album or playlist and pick “Add to DJ mood”.'));
}
function edit(m) {
  openPanel(); editing = m.id;
  const page = panel('dj');
  const name = node('input', 'field');
  name.value = m.name; name.setAttribute('aria-label', 'Mood name');
  name.oninput = () => { m.name = name.value.trim() || 'Mood'; m.about = m.about && MOODS.some(o => o.name === m.name) ? m.about : ''; saveMoods(); moodKeys(); };
  page.append(button('', '‹ Back', () => showDJ()), name, node('h2', '', 'Starts from'));
  if (!m.seeds.length) page.append(node('small', 'hint', 'Add 5 to 10 songs that sound like this mood. Play one and press the button below, or right-click anything in the player.'));
  m.seeds.forEach((s, i) => {
    const row = node('div', 'pick'), words = node('span', 'words');
    words.append(node('b', '', s.title), node('small', '', s.type === 'song' ? s.artist : s.type));
    const gone = button('no', '×', () => { m.seeds.splice(i, 1); saveMoods(); edit(m); });
    gone.setAttribute('aria-label', `Remove ${s.title}`);
    row.append(cover(s.art, s.title, ''), words, gone); page.append(row);
  });
  page.append(button('go2', 'Add the song that’s playing', async () => {
    const x = $('name').textContent !== 'Nothing playing' && await nowSong();
    x ? addSeed(m, x, 'song') : say('Play a song first.');
  }));
  const choice = (label, value, options, set) => {
    const row = node('label', 'opt'), sel = node('select', 'btn');
    for (const [v, text] of options) { const o = node('option', '', text); o.value = v; sel.append(o); }
    sel.value = value; sel.onchange = () => set(sel.value);
    row.append(node('span', '', label), sel); page.append(row); return sel;
  };
  if (moodSource(m) !== 'youtube') {
    const sel = choice('Add one of your playlists', '', [['', 'Choose…']], v => {
      const p = library?.playlist.find(o => o.id === v);
      if (p) addSeed(m, p, 'playlist');
    });
    (library ? Promise.resolve() : loadLibrary()).then(() => {
      for (const p of library?.playlist || []) { const o = node('option', '', p.title); o.value = p.id; sel.append(o); }
    });
  }
  page.append(node('h2', '', 'When it starts'));
  choice('Volume', m.volume, [['', 'Leave it'], ...[20, 30, 40, 50, 60, 70, 80, 90, 100].map(v => [v, `${v}%`])], v => { m.volume = v; saveMoods(); });
  choice('Theme', m.theme, [['', 'Leave it'], ...Object.keys(THEMES).map(t => [t, t])], v => { m.theme = v; saveMoods(); });
  choice('DJ talks', m.talk, [[0, 'Never'], [1, 'Every song'], [2, 'Every 2 songs'], [3, 'Every 3 songs'], [5, 'Every 5 songs']], v => { m.talk = +v; saveMoods(); });
  const key = node('div', 'opt'), id = `mood_${m.id}`;
  const set = button('btn', (binds[id] || 'Not set').replace('Control', 'Ctrl').replaceAll('+', ' + '), () => {
    recording = id; desk.keys({}); set.textContent = 'Press keys…';
    const wait = setInterval(() => { if (!recording) { clearInterval(wait); if (page.isConnected) edit(m); } }, 200);
  });
  key.append(node('span', '', 'Keybind'), set); page.append(key);
  if (m.banned.length) page.append(button('', `Allow ${m.banned.length} blocked ${m.banned.length === 1 ? 'song' : 'songs'} again`, () => { m.banned = []; m.score = {}; saveMoods(); edit(m); }));
  page.append(button('go2', 'Play this mood', () => { if (!m.seeds.length) return say('Add a few songs first.'); showDJ(); startMood(m); }));
  if (!MOODS.some(o => o.id === m.id)) {
    const del = button('danger', 'Delete mood', () => {
      if (del.textContent === 'Delete mood') return del.textContent = 'Press again to delete';
      if (dj?.mood === m) stopDJ(true);
      moods = moods.filter(o => o !== m); delete ACTIONS[id]; delete binds[id]; saveMoods(); apply(); showDJ();
    });
    page.append(del);
  }
}
$('statsbtn').insertAdjacentHTML('beforebegin', '<button id="djbtn">DJ</button>');
$('djbtn').onclick = () => { $('settings').hidden = true; showDJ(); };

// Each mood can have its own shortcut
function moodKeys() {
  for (const m of moods) { ACTIONS[`mood_${m.id}`] = `DJ: ${m.name}`; binds[`mood_${m.id}`] = binds[`mood_${m.id}`] || ''; }
  drawKeys();
}
moodKeys(); apply();
desk.onAction(a => { const m = a.startsWith('mood_') && moods.find(o => `mood_${o.id}` === a); if (m) startMood(m); });

// "Add to DJ mood" in the right-click menu
const addRow = (x, type) => ['Add to DJ mood…', () => fill(`Add “${x.title}” to`, moods.map(m => [m.name, () => addSeed(m, x, type)])), true];
const plainSongRows = songRows, plainOtherRows = otherRows;
songRows = (x, place, playing) => [...plainSongRows(x, place, playing), addRow(x, 'song')];
otherRows = (x, type) => [...plainOtherRows(x, type), addRow(x, type)];

document.head.insertAdjacentHTML('beforeend', `<style>
#past{display:flex;flex-wrap:wrap;gap:6px;flex-basis:100%;padding:4px 0}#past[hidden]{display:none}
.chip{display:flex;align-items:center;border-radius:20px;background:#ffffff14;font-size:12px}.chip button{padding:5px 4px 5px 11px;font-size:12px;border-radius:20px}
.chip .gone{padding:5px 9px;opacity:.6}#past .wipe{font-size:11px;opacity:.6}
body.vinyl #art,body.vinyl #tart,body.vinyl #toast>.nart{position:relative;overflow:hidden;border-radius:50%!important}
body.vinyl #art::before,body.vinyl #tart::before,body.vinyl #toast>.nart::before{content:'';position:absolute;inset:0;border-radius:50%;
  background:radial-gradient(circle closest-side,#0b0912 0 9%,#0000 10% 57%,#ffffff55 58% 61%,#100c18f2 62% 72%,#2c2440f2 75%,#100c18f2 78% 85%,#2c2440f2 88%,#100c18f2 91% 100%)}
body.vinyl #art::after,body.vinyl #tart::after,body.vinyl #toast>.nart::after{content:'';position:absolute;inset:0;border-radius:50%;
  background:conic-gradient(#0000 0 30deg,#ffffff38 55deg,#0000 80deg 210deg,#ffffff24 235deg,#0000 260deg)}
body.vinyl:not(.game) #art,body.vinyl:not(.game) #tart,body.vinyl:not(.game) #toast>.nart{animation:vinyl 4s linear infinite!important;animation-play-state:paused!important}
body.vinyl:not(.game) #art.playing,body.vinyl:not(.game):has(#art.playing) #tart,body.vinyl:not(.game):has(#art.playing) #toast>.nart{animation-play-state:running!important}
@keyframes vinyl{to{rotate:360deg}}
#toast .t[data-dj]::after{content:attr(data-dj)!important;color:var(--b);opacity:1!important;font-weight:700}
.dj,.mover{grid-column:1/-1;display:flex;flex-direction:column;gap:8px;padding:0 4px;align-items:stretch}
.dj h2,.mover h2{margin:8px 0 0;font-size:14px}.dj button,.mover button{border-radius:20px;border:1px solid color-mix(in srgb,var(--a) 45%,transparent);padding:7px 14px;font-size:12px}
.dj>button:first-child{align-self:flex-start}
.opt select{padding:6px 10px;border-radius:20px;border:1px solid color-mix(in srgb,var(--a) 45%,transparent);font:inherit;font-size:12px}
#djbtn{border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:20px;padding:6px 14px}
.field{padding:9px 14px;border-radius:12px;background:#0005;border:1px solid #ffffff28;color:inherit;font:inherit}
.dj .go2,.mover .go2{background:var(--b);color:var(--bg);font-weight:700;border-color:var(--b)}.dj .danger{background:#d92b3a;border-color:#ff6b78;color:#fff}
.pick{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:12px;background:#ffffff0d}
.pick i{flex:none;width:38px;height:38px;border-radius:9px;background:linear-gradient(135deg,var(--a),var(--b)) center/cover;display:grid;place-items:center;font-style:normal;font-weight:700}
.pick .words{flex:1;min-width:0}.pick .words>*{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pick b{font-size:13px}.pick small{font-size:11px;opacity:.65}
.miss,.hint{display:block;opacity:.65;font-size:12px}
.moods{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}
.mood{position:relative;height:118px;padding:12px;border-radius:18px;display:flex;flex-direction:column;justify-content:flex-end;
  background:linear-gradient(160deg,var(--c),var(--d));transition:scale .15s,filter .15s}
.mood:hover{filter:brightness(1.15);scale:1.02}.mood.on{outline:2px solid #fff;box-shadow:0 0 20px var(--c)}
.mood b{font-size:16px}.mood span{font-size:11px;opacity:.85}
.dj .mood .start{position:absolute;inset:0;border:0;border-radius:18px;background:none}.dj .mood .edit{position:absolute;top:8px;right:8px;z-index:1;padding:3px 10px;font-size:11px;background:#0005;border:0}
.mood b,.mood span{pointer-events:none}.dj button.mood.new{background:none;border:2px dashed #ffffff40;justify-content:center;align-items:center;font-size:14px;border-radius:18px}
.air{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;background:linear-gradient(100deg,color-mix(in srgb,var(--a) 35%,transparent),color-mix(in srgb,var(--b) 18%,transparent))}
.air .words{flex:1}.air small{display:block;font-size:11px;font-weight:800;color:var(--b)}.air b{font-size:15px}
.wave{display:flex;gap:3px;align-items:center;height:30px}.wave u{width:4px;height:100%;border-radius:2px;background:linear-gradient(var(--b),var(--a));animation:bounce .6s ease-in-out infinite alternate}
.wave u:nth-child(2n){animation-duration:.85s;animation-delay:-.3s}.wave u:nth-child(3n){animation-duration:.45s}body.game .wave u{animation:none;height:40%}
.opt{display:flex;justify-content:space-between;align-items:center;font-size:13px;gap:10px}.opt select{max-width:60%;background:var(--bg);color:inherit}
.mix{display:flex;align-items:center;gap:10px;font-size:12px;margin-top:6px}.mix input{flex:1}</style>`);

$('settings').insertAdjacentHTML('beforeend', '<p style="margin:14px 0 2px;text-align:center;font-size:12px;opacity:.7">made by h04x &lt;3 with Claude</p>');
