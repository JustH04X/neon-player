// Right-click menu for songs, albums, playlists and artists
$('p').insertAdjacentHTML('beforeend', '<div id="menu" role="menu" hidden></div>');
const menu = $('menu');
let spot = { x: 0, y: 0 };
const closeMenu = () => { menu.hidden = true; };

function place_menu() {
  const r = $('p').getBoundingClientRect(), s = +$('p').style.scale || 1;
  menu.style.maxHeight = Math.min(420, (innerHeight - 16) / s) + 'px';
  const x = Math.max(8, Math.min(spot.x, innerWidth - menu.offsetWidth * s - 8));
  const y = Math.max(8, Math.min(spot.y, innerHeight - menu.offsetHeight * s - 8));
  menu.style.left = (x - r.left) / s + 'px';
  menu.style.top = (y - r.top) / s + 'px';
}
// rows are [label, action]; an action that returns true keeps the menu open
function fill(title, rows) {
  menu.textContent = '';
  const head = document.createElement('small');
  head.textContent = title; menu.append(head);
  for (const row of rows.filter(Boolean)) {
    if (row instanceof Element) { menu.append(row); continue; }
    const b = document.createElement('button');
    b.textContent = row[0]; b.setAttribute('role', 'menuitem');
    b.onclick = async e => { e.stopPropagation(); if (!row[2]) closeMenu(); await row[1](); };
    menu.append(b);
  }
  menu.hidden = false; place_menu();
}

const ctx = (act, x, type, extra) => desk.music('ctx', { act, id: x.id, kind: type, ...extra });
const run = async (act, x, type, done, extra) => {
  const r = await ctx(act, x, type, extra);
  say(r && r.error ? r.error : done);
  return !(r && r.error);
};
const refreshLibrary = () => { seen.clear(); loading = null; loadLibrary(); };
function copy(url) {
  if (!url) return say('No link for this one.');
  const box = document.createElement('textarea');
  box.value = url; document.body.append(box); box.select();
  document.execCommand('copy'); box.remove(); say('Link copied');
}
async function goTo(x, type, want) {
  const r = await ctx('info', x, type);
  const hit = r && r[want];
  if (!hit) return say((r && r.error) || `Couldn’t find that ${want}.`);
  mini(false); openCollection(hit, want);
}
async function addToPlaylist(x, type) {
  fill(x.title, [['Loading your playlists…', () => {}, true]]);
  const r = await ctx('playlists', x, type);
  if (menu.hidden) return;
  if (r.error) return fill(x.title, [[r.error, closeMenu]]);
  const name = document.createElement('input');
  name.placeholder = 'New playlist name, then Enter'; name.setAttribute('aria-label', 'New playlist name');
  name.onkeydown = async e => {
    if (e.key !== 'Enter' || !name.value.trim()) return;
    closeMenu();
    if (await run('new', x, type, `Created “${name.value.trim()}”`, { name: name.value.trim() })) refreshLibrary();
  };
  fill('Add to playlist', [name, ...r.items.map(p => [p.title, async () => {
    if (await run('add', x, type, `Added to ${p.title}`, { playlist: p.id })) refreshLibrary();
  }])]);
}

// Where a tile sits in the Up next list, or -1 when that isn't the page showing
const queuePlace = c => $('head').textContent === 'Up next' && c?.parentElement === $('grid') ? [...$('grid').children].indexOf(c) : -1;

function songRows(x, place, playing) {
  const pin = [isPinned(x, 'song') ? 'Unpin' : 'Pin to home', () => togglePin(x, 'song')];
  const remove = place >= 0 && ['Remove from queue', async () => {
    if (x.src === 'youtube') list = list.filter((_, i) => i !== at + 1 + place);
    else if (!await run('remove', x, 'song', 'Removed from the queue', { index: place })) return;
    setTimeout(upNext, 200);
  }];
  const play = !playing && ['Play now', () => x.src === 'youtube' ? playList([x], 0) : start({ songs: [x.id] })];
  const queue = playing ? [] : [['Play next', () => enqueue(x, true)], ['Add to queue', () => enqueue(x, false)]];
  // only for the song that's on, since the card shows where it's up to
  const card = playing && ['Share card', () => shareCard()];
  if (x.src === 'youtube') return [card, play, ...queue, remove,
    ['Start radio', async () => {
      const r = await desk.ytradio(x.id);
      if (r.error || !r.items.length) return say(r.error || 'No radio for this song.');
      playList([x, ...r.items.filter(s => s.id !== x.id)], 0);
    }],
    x.artist && ['More from this artist', () => { mini(false); choose('youtube'); $('q').value = x.artist; $('q').onkeydown({ key: 'Enter' }); }],
    pin, ['Copy link', () => copy(`https://music.youtube.com/watch?v=${x.id}`)]];
  return [card, play, ...queue, remove,
    ['Start station', () => run('station', x, 'song', 'Station started')],
    ['Add to playlist…', () => addToPlaylist(x, 'song'), true],
    ['Add to library', async () => { if (await run('library', x, 'song', 'Saved to your library')) refreshLibrary(); }],
    ['Like', () => run('rate', x, 'song', 'Liked', { value: 1 })],
    ['Suggest less like this', () => run('rate', x, 'song', 'You’ll get less like this', { value: -1 })],
    ['Go to artist', () => goTo(x, 'song', 'artist')],
    ['Go to album', () => goTo(x, 'song', 'album')],
    pin, ['Copy link', async () => copy((await ctx('info', x, 'song')).url)]];
}
function otherRows(x, type) {
  const pin = [isPinned(x, type) ? 'Unpin' : 'Pin to home', () => togglePin(x, type)];
  const link = ['Copy link', async () => copy((await ctx('info', x, type)).url)];
  if (type === 'artist') return [['Open artist', () => openCollection(x, type)],
    ['Start station', () => run('station', x, type, 'Station started')], pin, link];
  const own = /^[pl]\./.test(x.id);
  return [['Open', () => openCollection(x, type)],
    ['Play', () => start({ [type]: x.id, shuffle: false })],
    ['Shuffle', () => start({ [type]: x.id, shuffle: true })],
    ['Play next', () => run('queue', x, type, `Playing next: ${x.title}`, { next: true })],
    ['Add to queue', () => run('queue', x, type, `Added to queue: ${x.title}`)],
    !own && ['Add to library', async () => { if (await run('library', x, type, 'Saved to your library')) refreshLibrary(); }],
    ['Like', () => run('rate', x, type, 'Liked', { value: 1 })],
    type === 'album' && ['Go to artist', () => goTo(x, type, 'artist')],
    pin, link];
}
function openMenu(e, x, type, card, playing) {
  e.preventDefault(); e.stopPropagation();
  spot = { x: e.clientX, y: e.clientY };
  armed = false; // don't minimise while the menu is being used
  fill(x.title, type === 'song' ? songRows(x, queuePlace(card), playing) : otherRows(x, type));
}

const pinOnly = pinnable;
pinnable = (c, x, type) => { pinOnly(c, x, type); c.oncontextmenu = e => openMenu(e, x, type, c); };
drawPins();
// Right-click the cover or title of the song that's playing
for (const el of [$('art'), $('name').closest('.t')]) el.oncontextmenu = async e => {
  e.preventDefault();
  const spotEvent = { clientX: e.clientX, clientY: e.clientY, preventDefault() {}, stopPropagation() {} };
  const x = onYT() ? list[at] : (await desk.music('now')).item;
  if (x) openMenu(spotEvent, x, 'song', null, true);
};

addEventListener('pointerdown', e => { if (!e.target.closest('#menu')) closeMenu(); }, true);
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); }, true);
const showWithMenu = show;
show = v => { if (!v) closeMenu(); showWithMenu(v); };
setInterval(() => { if (!menu.hidden) last = Date.now(); }, 500);

document.head.insertAdjacentHTML('beforeend', `<style>
#menu{position:absolute;z-index:8;width:220px;overflow:auto;padding:6px;border-radius:14px;background:color-mix(in srgb,var(--bg) 92%,#000);
  border:1px solid color-mix(in srgb,var(--a) 55%,transparent);box-shadow:0 12px 34px #000a;scrollbar-width:thin}
#menu[hidden]{display:none}
#menu small{display:block;padding:4px 10px 6px;opacity:.6;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#menu button{display:block;width:100%;text-align:left;padding:7px 10px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#menu input{width:100%;box-sizing:border-box;margin-bottom:4px;padding:7px 10px;border-radius:8px;border:1px solid #fff3;background:#0006;color:inherit;font:inherit;font-size:13px}</style>`);

$('art').onclick = async () => {
  if (unlocked) return;
  if ($('name').textContent === 'Nothing playing') return say('Play something first.');
  mini(false);
  // YT Music songs don't come with an album here, so show what's coming next
  if (onYT()) return upNext();
  const x = (await desk.music('now')).item;
  if (x) goTo(x, 'song', 'album');
};
