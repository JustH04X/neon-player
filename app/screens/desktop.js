document.head.insertAdjacentHTML('beforeend', `<style>
html,body{background:transparent!important;margin:0;padding:0;min-height:0;overflow:hidden}
.p{position:fixed;top:0;left:calc(50% - 310px);width:620px;margin:0}
#toast{right:auto;left:calc(100% - 276px);top:16px}
#grid{max-height:55vh}#back,#add,#like{display:none!important}
.unlocked .p,.unlocked #toast{cursor:move;outline:2px dashed #5cf2ff}</style>`);
let playing = '', unlocked = false, drag, through = true;
$('name').textContent = $('tname').textContent = 'Nothing playing';
$('by').textContent = $('tby').textContent = 'Pick a song to start';
$('art').style.background = $('tart').style.background = col(0);
a.onloadedmetadata = a.ontimeupdate = null; $('dur').textContent = '0:00';
$('q').placeholder = 'Search songs, then press Enter';
$('head').textContent = ''; $('grid').textContent = '';

$('fold').onclick = () => { const open = $('p').classList.contains('min'); mini(!open); if (open) setTimeout(() => $('q').focus(), 350); };
$('hide').insertAdjacentHTML('beforebegin', '<button id="lock">Unlock</button><button id="dock">Dock</button>');
$('hide').insertAdjacentHTML('afterend', '<button id="quit" aria-label="Quit">⏻</button>');
$('quit').onclick = desk.quit;
$('dock').onclick = async () => $('dock').textContent = await desk.dock() ? 'Undock' : 'Dock';

// Saved positions
const movable = ['p', 'toast'];
const place = (id, x, y) => {
  const el = $(id);
  el.style.left = Math.max(0, Math.min(x, innerWidth - el.offsetWidth * (+el.style.scale || 1))) + 'px';
  el.style.top = Math.max(0, Math.min(y, innerHeight - 60)) + 'px';
};
for (const id of movable) {
  try { const s = JSON.parse(localStorage['pos-' + id]); place(id, s.x, s.y); } catch (e) {}
  $(id).addEventListener('pointerdown', e => {
    if (!unlocked || (id === 'p' && e.target.closest('button,input'))) return;
    const r = $(id).getBoundingClientRect();
    drag = { id, dx: e.clientX - r.left, dy: e.clientY - r.top };
    $(id).style.transition = 'none';
  });
}
addEventListener('pointerup', () => {
  if (!drag || drag.sizing) return;
  const el = $(drag.id);
  localStorage['pos-' + drag.id] = JSON.stringify({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) });
  el.style.transition = ''; drag = null;
});
// Clicks pass through to other apps unless the pointer is over the player
addEventListener('mousemove', e => {
  if (drag && !drag.sizing) {
    const x = e.clientX - drag.dx, y = e.clientY - drag.dy;
    place(drag.id, ...(window.snapped ? snapped(drag.id, x, y, e.altKey) : [x, y]));
  }
  const next = !grabbed && !drag && !e.target.closest('.p,#toast,#tour .tcard,#editbar,#roompanel,#starmap,#full button,#full .fbar,#full .fnext,#full:has(#glass:not([hidden]))');
  if (next !== through) desk.through(through = next);
});
$('lock').onclick = () => {
  unlocked = !unlocked;
  document.body.classList.toggle('unlocked', unlocked);
    clearTimeout(tt); $('toast').classList.toggle('show', unlocked);
};
$('toast').onclick = () => { if (!unlocked) show(true); };
const setPlay = on => $('play').innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="${on ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z'}"/></svg>`;

// Apple Music
let armed = false, front = false, active = 'apple', grabbed = false;
function setModes(shuffle, repeat) {
  if (typeof shuffle === 'number') $('shuf').classList.toggle('on', !!shuffle);
  if (typeof repeat !== 'number') return;
  $('rep').classList.toggle('on', !!repeat);
  $('rep').classList.toggle('one', repeat === 1);
  $('rep').title = ['Loop: off', 'Loop: this song', 'Loop: all'][repeat];
}
// Pins
let pins = [];
try { pins = JSON.parse(localStorage.pins || '[]'); } catch (e) {}
const isPinned = (x, type) => pins.some(p => p.id === x.id && p.type === type);
function togglePin(x, type) {
  pins = isPinned(x, type) ? pins.filter(p => !(p.id === x.id && p.type === type)) : [...pins, { ...x, type }];
  localStorage.pins = JSON.stringify(pins);
  for (const c of $('grid').children) if (c.dataset.key === type + x.id) c.classList.toggle('kept', isPinned(x, type));
  drawPins();
}
function pinnable(c, x, type) {
  c.dataset.key = type + x.id; c.classList.toggle('kept', isPinned(x, type));
  const b = document.createElement('span');
  b.className = 'pin'; b.title = 'Pin or unpin';
  b.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 3h8l-1 7 3 3v2h-5v6l-1 1-1-1v-6H6v-2l3-3z"/></svg>';
  b.onclick = e => { e.stopPropagation(); togglePin(x, type); };
  c.oncontextmenu = e => { e.preventDefault(); togglePin(x, type); };
  c.append(b);
  if (type === 'song') return;
  const go = document.createElement('span'), tag = document.createElement('small');
  go.className = 'go'; go.title = 'Play all'; go.textContent = '▶';
  go.onclick = e => { e.stopPropagation(); start({ [type]: x.id, shuffle: false }); };
  tag.textContent = type === 'album' ? 'Album' : 'Playlist';
  c.append(go, tag);
}
function openPin(p) {
  if (p.type !== 'song') return openCollection(p, p.type);
  const songs = pins.filter(q => q.type === 'song' && q.src === p.src);
  if (p.src === 'youtube') return playList(songs, songs.findIndex(q => q.id === p.id));
  start({ songs: songs.map(q => q.id), startWith: songs.findIndex(q => q.id === p.id) });
}
$('head').insertAdjacentHTML('beforebegin', '<h2 id="pinhead" hidden>Pinned</h2><div id="pins" hidden></div>');
function drawPins() {
  $('pins').textContent = '';
  $('pins').hidden = $('pinhead').hidden = !front || !pins.length;
  if ($('pins').hidden) return;
  for (const p of pins) { tile(p, () => openPin(p), p.type); $('pins').append($('grid').lastChild); }
}
$('q').insertAdjacentHTML('afterend', '<button id="home">My playlists</button><button id="signin">Sign in</button><button id="reload">Reload</button>');
$('q').oninput = null;
$('q').placeholder = 'Search Apple Music, then press Enter';
$('signin').onclick = desk.signin;
$('reload').onclick = () => { desk.reload(); $('head').textContent = 'Reloading Apple Music. Give it a few seconds.'; };
function tile(x, fn, type) {
  card(x.title, '#4a1c73', '', fn);
  const c = $('grid').lastChild; c.title = x.artist;
  if (x.art) c.querySelector('i').style.background = `center/cover url("${x.art}")`;
  const note = svg('M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z');
  c.insertAdjacentHTML('beforeend', x.src === 'youtube' ? `<span class="from yt" title="YouTube Music">${svg('M3 6h18v12H3zM10 9l5 3-5 3z')}YT</span>`
    : x.local ? `<span class="from" title="Your own library">${note}</span>` : `<span class="from apple" title="Apple Music">${note}Apple</span>`);
  if (type) pinnable(c, x, type);
  if (type === 'song') for (const [cls, label, title, next] of [['soon', '⇥', 'Play next', true], ['add', '+', 'Add to queue', false]]) {
    const b = document.createElement('span');
    b.className = cls; b.textContent = label; b.title = title;
    b.onclick = e => { e.stopPropagation(); enqueue(x, next); };
    c.append(b);
  }
}
let request = 0;
async function start(queue) {
  if (active === 'youtube') leaveYouTube();
  const r = await desk.music('play', queue);
  if (r && r.error) $('head').textContent = r.error;
  else armed = true;
}
async function view(label, cmd, arg, onPick) {
  const mine = ++request;
  front = cmd === 'recent'; drawPins();
  $('head').textContent = 'Loading…'; $('grid').textContent = '';
  $('grid').classList.toggle('recent', cmd === 'recent');
  const r = await desk.music(cmd, arg);
  if (mine !== request) return;
  if (r.error) { $('head').textContent = r.error; return; }
  $('head').textContent = r.items.length ? label : 'Nothing here yet.';
  const songs = r.items.filter(x => !x.kind || x.kind === 'song');
  r.items.forEach(x => {
    const kind = x.kind || { playlists: 'playlist', albums: 'album' }[cmd] || 'song';
    tile(x, () => kind === 'song' ? onPick(x, songs.indexOf(x), songs) : openCollection(x, kind), kind);
  });
}
// Playlists and albums fill in as you scroll, rather than all at once
async function gradual(label, cmd, kind) {
  const mine = ++request, grid = $('grid');
  front = false; drawPins();
  $('head').textContent = 'Loading…'; grid.textContent = ''; grid.classList.remove('recent'); grid.scrollTop = 0;
  // if the library was already read in the background, there's nothing to wait for
  const ready = library?.[kind];
  let found = ready ? [...ready] : [], next = ready ? null : 0, shown = 0, busy = false;
  const wantsMore = () => (shown < found.length || next !== null) && grid.clientHeight && grid.scrollTop + grid.clientHeight > grid.scrollHeight - 250;
  const more = async () => {
    if (busy || mine !== request) return;
    busy = true;
    if (shown >= found.length && next !== null) {
      const r = await desk.music(cmd, { offset: next });
      if (mine !== request) return;
      if (r.error) { $('head').textContent = r.error; busy = false; return; }
      found.push(...r.items); next = r.next ?? null;
    }
    for (const x of found.slice(shown, shown + 18)) tile(x, () => openCollection(x, kind), kind);
    shown = Math.min(found.length, shown + 18);
    $('head').textContent = found.length ? label : 'Nothing here yet.';
    busy = false;
    if (wantsMore()) setTimeout(more, 60);
  };
  grid.onscroll = () => { if (mine === request && wantsMore()) more(); };
  await more();
}
const home = () => gradual('Your playlists', 'playlists', 'playlist');
const albums = () => gradual('Your albums', 'albums', 'album');
async function openCollection(x, kind) {
  const play = extra => start({ [kind]: x.id, ...extra });
  const loading = view(x.title, 'tracks', { id: x.id, kind }, (s, i) => play({ startWith: i }));
  const mine = request;
  await loading;
  if (mine !== request) return;
  for (const [label, shuffle] of [['Play all', false], ['Shuffle', true]]) {
    const b = document.createElement('button');
    b.className = 'all'; b.textContent = label; b.onclick = () => play({ shuffle });
    $('head').append(b);
  }
}
$('home').onclick = home;
$('home').insertAdjacentHTML('afterend', '<button id="albums">My albums</button>');
$('albums').onclick = albums;
let recent = () => view('Recently played', 'recent', null, (x, i, all) => start({ songs: all.map(s => s.id), startWith: i }));
$('home').insertAdjacentHTML('beforebegin', '<button id="latest">Recent</button>');
$('latest').onclick = () => recent();
$('grid').addEventListener('wheel', e => { if ($('grid').classList.contains('recent')) { e.preventDefault(); $('grid').scrollLeft += e.deltaY + e.deltaX; } }, { passive: false });
document.head.insertAdjacentHTML('beforeend', '<style>#grid.recent{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:105px;overflow:auto hidden;scrollbar-width:thin}</style>');
document.head.insertAdjacentHTML('beforeend', `<style>#albums,.all{border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:20px;padding:6px 14px}
.all{margin-left:10px;font-size:13px}.c small{display:block;opacity:.6;font-size:11px}
.go{position:absolute;right:11px;bottom:45px;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--b);color:var(--bg);font-size:12px}</style>`);
const fold = $('fold').onclick;
$('fold').onclick = () => { const opening = $('p').classList.contains('min'); fold(); if (opening && !$('grid').children.length) recent(); };
$('q').onkeydown = e => {
  const q = $('q').value.trim();
  if (e.key === 'Enter' && q) view('Songs', 'search', q, (x, i, all) => start({ songs: all.map(s => s.id), startWith: i }));
};
$('play').onclick = () => desk.music('toggle');
$('next').onclick = () => desk.music('next');
$('prev').onclick = () => desk.music('prev');
$('shuf').onclick = async () => setModes(await desk.music('shuffle'), undefined);
$('rep').onclick = async () => setModes(undefined, await desk.music('repeat'));
$('vol').oninput = e => desk.music('volume', e.target.value / 100);
$('pos').onchange = e => desk.music('seek', e.target.value / 1000);
$('pos').oninput = null;
async function poll() {
  const s = await desk.music('state');
  if (active === 'apple' && s && s.title) {
    $('name').textContent = $('tname').textContent = s.title;
    $('by').textContent = $('tby').textContent = s.artist;
    if (s.art) $('art').style.background = $('tart').style.background = `center/cover url("${s.art}")`;
    setPlay(s.playing); setModes(s.shuffle, s.repeat); $('art').classList.toggle('playing', s.playing);
    $('now').textContent = fmt(s.pos); $('dur').textContent = fmt(s.dur);
    if (document.activeElement !== $('pos')) $('pos').value = s.pos / s.dur * 1000 || 0;
    if (playing !== s.title && !want) toast();
    playing = s.title;
  }
  setTimeout(poll, 500);
}
poll();
