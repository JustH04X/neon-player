// Home page: pins on top, then recent plays, playlists, albums and every library song
function section(title, items, click, more) {
  const sec = document.createElement('div'), head = document.createElement('div'), row = document.createElement('div');
  sec.className = 'sec'; head.className = 'sechead'; row.className = more ? 'tiles' : 'tiles row';
  head.innerHTML = `<h2>${title}</h2>`;
  if (!more) for (const [sign, step] of [['‹', -1], ['›', 1]]) {
    const b = document.createElement('button');
    b.textContent = sign; b.className = 'arrow'; b.setAttribute('aria-label', step < 0 ? 'Scroll back' : 'Scroll forward');
    b.onclick = () => row.scrollBy({ left: step * row.clientWidth * .8, behavior: 'smooth' });
    head.append(b);
  }
  sec.append(head, row); $('grid').append(sec);
  const add = list => list.forEach(x => {
    const kind = x.kind || 'song';
    tile(x, () => click(x, kind), kind); row.append($('grid').lastChild);
  });
  if (!more) return add(items);
  // Songs come 30 at a time, so a big library doesn't load every cover at once
  let shown = 0;
  const b = document.createElement('button');
  b.className = 'all'; b.textContent = 'Show more songs';
  b.onclick = () => { add(items.slice(shown, shown += 30)); b.hidden = shown >= items.length; };
  sec.append(b); b.onclick();
}
function showHearted(all) {
  if (!myHearts.length) return;
  const az = localStorage.heartSort === 'az';
  // kept newest first; A to Z is by title
  const songs = [...myHearts];
  if (az) songs.sort((x, y) => x.title.localeCompare(y.title, undefined, { sensitivity: 'base', numeric: true }));
  section('Hearted songs', songs, x => {
    if (x.src === 'youtube') { const from = songs.filter(s => s.src === 'youtube'); return playList(from, from.indexOf(x)); }
    const from = songs.filter(s => s.src !== 'youtube');
    start({ songs: from.map(s => s.id), startWith: from.indexOf(x) });
  }, all);
  const sec = $('grid').lastChild;
  sortButtons(sec, 'Sort hearted songs', az, value => { localStorage.heartSort = value; sec.remove(); showHearted(all); });
  $('grid').prepend(sec);
}
function sortButtons(sec, name, az, pick) {
  const sort = document.createElement('div');
  sort.className = 'sort'; sort.setAttribute('role', 'group'); sort.setAttribute('aria-label', name);
  for (const [value, label] of [['new', 'Newest'], ['az', 'A–Z']]) {
    const b = document.createElement('button'), on = az === (value === 'az');
    b.type = 'button'; b.textContent = label; b.className = on ? 'on' : ''; b.setAttribute('aria-pressed', on);
    b.onclick = () => pick(value);
    sort.append(b);
  }
  sec.querySelector('h2').after(sort);
}
// Your library is remembered on this PC, so it shows at once and is checked again quietly
const shelf = new Promise(done => {
  try {
    const open = indexedDB.open('library', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kept');
    open.onsuccess = () => done(open.result); open.onerror = () => done(null);
  } catch (e) { done(null); }
});
const onShelf = async (mode, act) => {
  const db = await shelf;
  if (!db) return;
  return new Promise(done => {
    try { const r = act(db.transaction('kept', mode).objectStore('kept')); r.onsuccess = () => done(r.result); r.onerror = () => done(); }
    catch (e) { done(); }
  });
};
const kept = name => onShelf('readonly', s => s.get(name));
const keep = (name, value) => onShelf('readwrite', s => s.put(value, name));
const checked = {};
// looks again in the background, no more than every five minutes
function recheck(name, fetch) {
  if (Date.now() - (checked[name] || 0) < 300000) return;
  checked[name] = Date.now();
  fetch().then(r => { if (r?.items) keep(name, r.items); else checked[name] = 0; }).catch(() => checked[name] = 0);
}
// Your whole library. Apple hands it over A to Z; the dates are only fetched if you ask for Newest.
async function newestFirst(byName) {
  // the list stops at 1000 songs, and the newest could be past that
  const [every, r] = await Promise.all([byName.length >= 1000 ? desk.music('songs', { all: true }) : { items: byName }, desk.music('albumdates')]);
  if (every.error) return every;
  if (r.error) return r;
  const dates = new Map();
  // by album and artist, or by album alone for compilations
  for (const a of r.items) for (const key of [`${a.album}|${a.artist}`, a.album]) if (a.added > (dates.get(key) || '')) dates.set(key, a.added);
  const added = s => dates.get(`${s.album}|${s.artist}`) || dates.get(s.album) || '';
  if (!every.items.some(added)) return { error: 'Apple didn’t say when these were added' };
  return { items: [...every.items].sort((x, y) => added(y).localeCompare(added(x))) };
}
async function showSongs(byName, old) {
  const mine = request;
  let az = localStorage.songSort !== 'new', songs = byName, problem = '';
  const known = az ? null : await kept('newest');
  if (mine !== request) return;
  if (known) { songs = known; recheck('newest', () => newestFirst(byName)); }
  else if (!az) {
    const label = old?.querySelector('.sort button'), head = $('head').textContent;
    if (label) { label.textContent = 'Loading…'; label.disabled = true; } else $('head').textContent = 'Sorting by newest…';
    const r = await newestFirst(byName).catch(e => ({ error: e.message }));
    // worth keeping even if you've moved to another page meanwhile
    if (r.items) { keep('newest', r.items); checked.newest = Date.now(); }
    if (mine !== request) return;
    $('head').textContent = head === 'Loading…' ? '' : head;
    if (r.items) songs = r.items;
    else { problem = r.error; az = true; }
  }
  // a few hundred around the one you picked: a queue of thousands is too much for Apple's player
  section('Your songs', songs, x => {
    const from = Math.max(0, songs.indexOf(x) - 50), queue = songs.slice(from, from + 500);
    start({ songs: queue.map(s => s.id), startWith: queue.indexOf(x) });
  }, true);
  const sec = $('grid').lastChild;
  sortButtons(sec, 'Sort your songs', az, value => { localStorage.songSort = value; showSongs(byName, sec); });
  if (problem) {
    const note = document.createElement('small');
    note.className = 'sortnote'; note.textContent = problem; sec.querySelector('.sechead').after(note);
  }
  if (old) old.replaceWith(sec);
}
document.head.insertAdjacentHTML('beforeend', `<style>.sort{display:flex;gap:4px;margin:0 8px 0 auto}
.sort button{font-size:11px;padding:4px 10px;border-radius:14px;border:1px solid color-mix(in srgb,var(--a) 45%,transparent)}
.sortnote{display:block;margin:0 0 6px;font-size:12px;color:var(--b)}
.sort button.on{background:var(--b);color:var(--bg);font-weight:700}</style>`);
// Each page asks only for what it shows
async function sectionsPage(wanted, pinsOnTop, extra) {
  const mine = ++request;
  front = pinsOnTop; drawPins();
  $('grid').textContent = ''; $('grid').classList.remove('recent'); $('head').textContent = 'Loading…';
  const songsFrom = items => (x, kind) => kind !== 'song' ? openCollection(x, kind)
    : start({ songs: items.map(s => s.id), startWith: items.indexOf(x) });
  let problem = '';
  for (const [title, cmd, kind, limit] of wanted) {
    // Home only shows a few, so it only asks for the first page
    const saved = cmd === 'songs' ? await kept('songs') : null;
    if (saved) recheck('songs', () => desk.music('songs'));
    const r = saved ? { items: saved } : await desk.music(cmd, limit ? { offset: 0 } : undefined);
    if (cmd === 'songs' && !saved && r.items) { keep('songs', r.items); checked.songs = Date.now(); }
    if (mine !== request) return;
    if (r.error) problem = r.error;
    else if (r.items.length) {
      const items = r.items.slice(0, limit).map(x => kind ? { ...x, kind } : x);
      if (cmd === 'songs') await showSongs(items);
      else section(title, items, songsFrom(items));
      $('head').textContent = '';
    }
  }
  if (extra) extra();
  // hearted songs go first: on Home as a row, on the Songs tab in full
  if (pinsOnTop) showHearted(false);
  else if (wanted.some(w => w[1] === 'songs')) showHearted(true);
  $('head').textContent = problem || ($('grid').children.length ? '' : 'Nothing here yet.');
}
// Home keeps it light: a few playlists and albums. The tabs have the rest.
const homePage = () => sectionsPage([['Your playlists', 'playlists', 'playlist', 8], ['Your albums', 'albums', 'album', 8]], true);
const recentPage = () => sectionsPage([['Recently played', 'recent']], false, () => {
  if (ytHistory.length) section('Recently played on YT Music', ytHistory, x => playList(ytHistory, ytHistory.indexOf(x)));
});
const songsPage = () => sectionsPage([['Your songs', 'songs']], false);
recent = homePage;
$('latest').textContent = 'Home';
$('latest').insertAdjacentHTML('afterend', '<button id="played">Recent</button>');
$('albums').insertAdjacentHTML('afterend', '<button id="songs">Songs</button>');
$('played').onclick = recentPage; $('songs').onclick = songsPage;
$('home').textContent = 'Playlists'; $('albums').textContent = 'Albums';
document.head.insertAdjacentHTML('beforeend', `<style>
#played,#songs{border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:20px;padding:6px 14px}
#songs[hidden]{display:none}
#grid:has(.sec){display:block;max-height:42vh}
.sechead{display:flex;align-items:center;gap:4px}.sechead h2{flex:1;margin:10px 6px 6px}
.arrow{font-size:18px;line-height:1;width:28px;height:28px;border-radius:50%;padding:0}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(105px,1fr));gap:6px}
.tiles.row{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:105px;overflow:auto hidden;scrollbar-width:none}
.sec .all{display:block;margin:10px auto}.sec .all[hidden]{display:none}
.from{position:absolute;left:11px;top:11px;display:flex;align-items:center;gap:3px;padding:2px 6px;border-radius:10px;font-size:10px;font-weight:700;color:#fff;background:#000b}
.from svg{width:11px;height:11px}.from.apple{background:#d92d55}.from.yt{background:#c4171d}</style>`);
choose(tab);

// Which of these pages you're on, filled in so it's obvious
const onTab = id => { for (const b of document.querySelectorAll('.find button:not(.src)')) b.classList.toggle('sel', !!id && b.id === id); };
document.querySelector('.find').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && !b.closest('#past') && b.id !== 'signin' && b.id !== 'reload') onTab(b.classList.contains('src') ? 'latest' : b.id);
});
// searching leaves whichever page you were on
$('q').addEventListener('input', () => onTab($('q').value.trim() ? '' : 'latest'));
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && $('q').value.trim()) onTab(''); });
onTab('latest');
document.head.insertAdjacentHTML('beforeend', '<style>.find button.sel:not(.src){background:var(--b)!important;border-color:var(--b)!important;color:var(--bg)!important;font-weight:700}</style>');
