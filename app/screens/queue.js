// Queue, "Up next", resume where you left off, and fades between songs
function say(text) {
  $('say').textContent = text; $('say').classList.add('show');
  clearTimeout(say.t); say.t = setTimeout(() => $('say').classList.remove('show'), 2200);
}
async function enqueue(x, next) {
  const done = next ? `Playing next: ${x.title}` : `Added to queue: ${x.title}`;
  if (x.src === 'youtube') {
    if (!onYT()) return $('name').textContent === 'Nothing playing' ? playList([x], 0) : say('Start a YT Music song first. Each source has its own queue.');
    list = [...list];
    list.splice(next ? at + 1 : list.length, 0, x);
    return say(done);
  }
  if (onYT()) return say('Start an Apple Music song first. Each source has its own queue.');
  const r = await desk.music(next ? 'playNext' : 'playLater', x.id);
  say(r && r.error ? r.error : done);
}
function upNext() {
  if (!onYT()) return view('Up next', 'queue', null, x => desk.music('jump', x.index));
  request++; front = false; drawPins(); $('grid').textContent = ''; $('grid').classList.remove('recent');
  const coming = list.slice(at + 1, at + 31);
  $('head').textContent = coming.length ? 'Up next' : 'Nothing queued after this song.';
  coming.forEach((x, i) => tile(x, () => { playAt(at + 1 + i); upNext(); }, 'song'));
}
$('latest').insertAdjacentHTML('afterend', '<button id="next-up">Up next</button>');
$('next-up').onclick = upNext;
$('p').insertAdjacentHTML('beforeend', '<div id="say" role="status"></div>');

// Fade setting
$('looks').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="fade"> Fade between songs</label>');
$('fade').checked = localStorage.fade !== 'off';
$('fade').onchange = e => localStorage.fade = e.target.checked ? 'on' : 'off';
setInterval(() => { if (!onYT()) desk.music('mix', { on: $('fade').checked, vol: $('vol').value / 100 * duck * talkDuck }); }, 300);
if (localStorage.volume) $('vol').value = localStorage.volume;
$('vol').addEventListener('input', () => localStorage.volume = $('vol').value);

// Resume: remember the queue and position, and load it again on the first press of play
let pending = null;
try { pending = JSON.parse(localStorage.resume || 'null'); } catch (e) {}
if (pending) {
  $('name').textContent = $('tname').textContent = pending.title;
  $('by').textContent = `${pending.artist} · press play to resume`;
  $('art').style.background = $('tart').style.background = `center/cover url("${pending.art}")`;
  $('now').textContent = fmt(pending.pos);
}
const playOrPause = $('play').onclick;
$('play').onclick = async () => {
  if (!pending) return playOrPause();
  const saved = pending;
  pending = null;
  if (saved.source === 'youtube') { playList(saved.list, saved.at); if (yt) yt.startAt = saved.pos; return; }
  const r = await desk.music('resume', saved);
  if (r && r.error) { pending = saved; say(r.error); }
};
setInterval(async () => {
  let now = null;
  if (onYT()) {
    if (yt && yt.getPlayerState() === 1) now = { source: 'youtube', list: list.slice(Math.max(0, at - 5), at + 50),
      at: Math.min(at, 5), pos: yt.getCurrentTime(), title: list[at].title, artist: list[at].artist, art: list[at].art };
  } else {
    const s = await desk.music('snapshot');
    if (s && s.playing) now = { source: 'apple', ...s };
  }
  if (now) { pending = null; localStorage.resume = JSON.stringify(now); }
}, 3000);

document.head.insertAdjacentHTML('beforeend', `<style>
#next-up{border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:20px;padding:6px 14px}
.add,.soon{position:absolute;bottom:45px;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#000b;color:#fff;font-size:15px;opacity:0}
.add{right:11px}.soon{left:11px}.c:hover .add,.c:hover .soon{opacity:1}
#say{position:absolute;left:50%;top:64px;translate:-50% 0;max-width:90%;padding:6px 14px;border-radius:20px;background:#000d;color:#fff;opacity:0;pointer-events:none;transition:opacity .25s;z-index:6}
#say.show{opacity:1}
#p>#say{opacity:0}#p>#say.show{opacity:1}
@keyframes rise{from{opacity:0;translate:0 8px}}
#grid>*,#pins>*{animation:rise .3s ease both}</style>`);

// Settings slides open and shut like the library does
document.head.insertAdjacentHTML('beforeend', `<style>
#p.p>#settings{transition:max-height .4s cubic-bezier(.4,0,.2,1),padding .4s cubic-bezier(.4,0,.2,1),opacity .3s,visibility .4s}
#settings[hidden]{display:grid!important;max-height:0;padding-top:0;padding-bottom:0;opacity:0;visibility:hidden;overflow:hidden}
.notrans,.notrans *,.notrans::before{transition:none!important}</style>`);
// First appearance: the outline draws itself, then the player fades in
function intro() {
  $('p').classList.add('notrans', 'off'); void $('p').offsetWidth;
  $('p').classList.remove('notrans'); void $('p').offsetWidth;
  $('p').classList.remove('off'); last = Date.now();
}

// Up next card: appears just before a song ends, switches to the new song, then fades
$('toast').insertAdjacentHTML('beforeend', '<div class="art nart"></div><div class="t nt"><small>Up next</small><b></b><span></span></div>');
document.head.insertAdjacentHTML('beforeend', `<style>
#toast>.nart,#toast>.nt{display:none}#toast.upnext>.art,#toast.upnext>.t{display:none}
#toast.upnext>.nart{display:block}#toast.upnext>.nt{display:block}
.nt small{display:block;font-size:11px;font-weight:700;color:var(--b)}
#toast.show>.art,#toast.show>.t{animation:rise .35s ease both}</style>`);
$('looks').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="announce"> Show the next song before it starts</label>');
$('announce').checked = localStorage.announce !== 'off';
$('announce').onchange = e => localStorage.announce = e.target.checked ? 'on' : 'off';
let told = null;
function peekYouTube() {
  if (!yt || yt.getPlayerState() !== 1 || !yt.getDuration()) return {};
  const i = upcoming();
  return { id: list[at].id, left: yt.getDuration() - yt.getCurrentTime(), next: i === null ? null : list[i] };
}
function endAnnouncement() {
  told = null;
  $('toast').classList.remove('upnext');
}
setInterval(async () => {
  const now = onYT() ? peekYouTube() : await desk.music('peek');
  if (!now || !now.id) return;
  if (told && now.id !== told) {
    // the new song has started: show it, then let the card fade
    endAnnouncement();
    setTimeout(toast, 250);
  } else if (told && now.left > 10) {
    // jumped back in the song
    endAnnouncement();
    if (!pinned) $('toast').classList.remove('show');
  } else if (!told && $('announce').checked && !unlocked && now.next && now.left > 0 && now.left <= 8) {
    told = now.id;
    const [art, text] = [$('toast').querySelector('.nart'), $('toast').querySelector('.nt')];
    art.style.background = `center/cover url("${now.next.art}")`;
    text.querySelector('b').textContent = now.next.title;
    text.querySelector('span').textContent = now.next.artist;
    text.querySelector('small').textContent = 'Up next';
    $('toast').classList.add('upnext');
    toast(); clearTimeout(tt);
  }
}, 500);

// Opening with a shortcut takes the mouse; closing gives it back
$('looks').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="mouse"> Take the mouse when I open it with a shortcut</label>');
$('mouse').checked = localStorage.mouse !== 'off';
$('mouse').onchange = e => localStorage.mouse = e.target.checked ? 'on' : 'off';
function grabMouse() {
  if (!$('mouse').checked || !want) return;
  grabbed = true; through = false; desk.grab(true);
}
function dropMouse() {
  if (!grabbed) return;
  grabbed = false; through = true; desk.grab(false);
}
const showOrHide = show;
show = v => { if (!v) dropMouse(); showOrHide(v); };
desk.onAction(a => { if (a === 'show' || a === 'search') grabMouse(); });
// Click anywhere outside the player, or press Escape, to get straight back to the game
addEventListener('pointerdown', e => { if (grabbed && !unlocked && !e.target.closest('#p,#toast,#full')) show(false); });
addEventListener('keydown', e => { if (grabbed && !unlocked && e.key === 'Escape' && $('full')?.hidden !== false) show(false); }, true);
addEventListener('blur', () => { if (grabbed) { grabbed = false; through = true; desk.grab(false); } });

// Apple search also looks through your own saved playlists and albums, shown first
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Your library is fetched ahead of time, so matching it is instant
let library = null, loading = null;
function loadLibrary() {
  return loading || (loading = (async () => {
    const playlists = await desk.music('playlists'), albums = await desk.music('albums');
    if (!playlists.error && !albums.error) { library = { playlist: playlists.items, album: albums.items }; keep('library', library); }
    loading = null;
  })());
}
kept('library').then(saved => { library = library || saved || null; });
setTimeout(loadLibrary, 8000);
setInterval(loadLibrary, 600000);
// Repeated searches come straight from memory
const seen = new Map();
function ask(cmd, q) {
  const key = `${cmd}/${q.toLowerCase()}`;
  if (!seen.has(key)) {
    if (seen.size > 40) seen.delete(seen.keys().next().value);
    seen.set(key, desk.music(cmd, q).then(r => { if (r.error) seen.delete(key); return r; }));
  }
  return seen.get(key);
}
async function searchApple() {
  const q = $('q').value.trim();
  if (!q) return recent();
  const mine = ++request;
  front = false; drawPins();
  $('grid').textContent = ''; $('grid').classList.remove('recent'); $('head').textContent = 'Searching…';
  // one slot per block, so rows keep their order whichever answer arrives first
  const [own, people, shop] = [0, 1, 2].map(() => $('grid').appendChild(document.createElement('div')));
  const put = (slot, ...args) => { section(...args); slot.append($('grid').lastChild); };
  const showOwn = () => {
    const words = plain(q).split(/\s+/);
    own.textContent = '';
    for (const [title, kind] of [['Your playlists', 'playlist'], ['Your albums', 'album']]) {
      const found = (library ? library[kind] : [])
        .filter(x => words.every(w => plain(`${x.title} ${x.artist}`).includes(w)))
        .map(x => ({ ...x, kind }));
      if (found.length) { put(own, title, found, x => openCollection(x, kind)); $('head').textContent = ''; }
    }
  };
  if (library) showOwn(); else loadLibrary().then(() => { if (mine === request) showOwn(); });
  const artists = ask('artists', q).then(r => {
    if (mine !== request || !r.items?.length) return;
    put(people, 'Artists', r.items, x => openCollection(x, 'artist'));
    $('head').textContent = '';
  });
  const catalogue = ask('search', q).then(r => {
    if (mine !== request) return;
    const items = r.items || [], songs = items.filter(x => !x.kind || x.kind === 'song');
    if (items.length) put(shop, 'From Apple Music', items, (x, kind) => kind !== 'song' ? openCollection(x, kind)
      : start({ songs: songs.map(s => s.id), startWith: songs.indexOf(x) }), true);
    $('head').textContent = r.error || '';
  });
  await Promise.all([artists, catalogue]);
  if (mine === request && !$('grid').querySelector('.c') && !$('head').textContent) $('head').textContent = 'Nothing found. Try another search.';
}
const otherSearch = $('q').onkeydown;
$('q').onkeydown = e => {
  const q = $('q').value.trim();
  if (tab !== 'apple' || e.key !== 'Enter' || (!/\s/.test(q) && readLink(q))) return otherSearch(e);
  searchApple();
};
$('src-apple').onclick = () => { choose('apple'); searchApple(); };

// Artists: round covers, and a page with their top songs and albums
document.head.insertAdjacentHTML('beforeend', '<style>.c[data-key^=artist] i{border-radius:50%}.c[data-key^=artist] .go,.c[data-key^=artist] small{display:none}</style>');
const openOther = openCollection;
openCollection = async (x, kind) => {
  if (kind !== 'artist') return openOther(x, kind);
  const mine = ++request;
  front = false; drawPins(); $('grid').textContent = ''; $('grid').classList.remove('recent'); $('head').textContent = 'Loading…';
  const r = await desk.music('artist', x.id);
  if (mine !== request) return;
  if (r.error) { $('head').textContent = r.error; return; }
  $('head').textContent = x.title;
  if (r.songs.length) section('Top songs', r.songs, s => start({ songs: r.songs.map(o => o.id), startWith: r.songs.indexOf(s) }));
  if (r.albums.length) section('Albums', r.albums.map(a => ({ ...a, kind: 'album' })), a => openCollection(a, 'album'));
};

// Search while you type, after a short pause
let typing;
$('q').addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => { if ($('q').value.trim().length > 1) $('q').onkeydown({ key: 'Enter' }); }, tab === 'youtube' ? 450 : 250);
});
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') clearTimeout(typing); });

// Album theme: the current cover, blurred, behind the player and the card
for (const id of ['p', 'toast']) {
  const back = document.createElement('div');
  back.className = 'backdrop'; back.setAttribute('aria-hidden', 'true');
  $(id).append(back);
}
document.head.insertAdjacentHTML('beforeend', `<style>
.backdrop{display:none;position:absolute;inset:0;z-index:-1;overflow:hidden;border-radius:inherit;pointer-events:none}
.backdrop::before{content:'';position:absolute;inset:-60px;background:var(--cover) center/cover;filter:blur(32px) saturate(calc(var(--sat) * 2))}
.backdrop::after{content:'';position:absolute;inset:0;background:linear-gradient(#0006,#0009)}
[data-look=Album] .backdrop{display:block}
[data-look=Album] #p>.backdrop,[data-look=Album] #toast.show>.backdrop{opacity:var(--solid)}
[data-look=Album] #p.off>.backdrop{opacity:0}
[data-look=Album] #p::before,[data-look=Album] #toast::before{display:none}</style>`);
function setCover() {
  const url = $('art').style.background.match(/url\("?([^")]+)/)?.[1];
  document.documentElement.style.setProperty('--cover', url ? `url("${url}")` : 'none');
}
new MutationObserver(setCover).observe($('art'), { attributes: true, attributeFilter: ['style'] });
setCover();
