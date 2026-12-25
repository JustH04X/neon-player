// Two sources: Apple Music (handled in desktop.js) and YouTube (played here)
let duck = 1; // the DJ lowers this while it talks
let tab = 'apple', yt = null, list = [], at = 0, shuffled = false, loopMode = 0, fails = 0;
const onYT = () => active === 'youtube';
let ytHistory = [];
try { ytHistory = JSON.parse(localStorage.ytrecent || '[]'); } catch (e) {}

// Stands in for the embedded player and drives the hidden YouTube Music window
const YTM = { Player: class {
  constructor(el, o) {
    this.o = o; this.state = -1; this.volume = 70;
    this.timer = setInterval(() => this.poll(), 500);
    setTimeout(() => o.events.onReady({ target: this }));
  }
  loadVideoById(id) {
    Object.assign(this, { id, pos: 0, dur: 0, state: -1, seen: false, done: false, since: Date.now() });
    desk.ytm('load', id);
  }
  async poll() {
    const id = this.id;
    if (!id || this.done || this.busy) return;
    this.busy = true;
    const r = await desk.ytm('state', { id, volume: this.volume / 100 * duck * talkDuck, fade: localStorage.fade !== 'off' });
    this.busy = false;
    if (id !== this.id || this.gone) return;
    if (r.consent) { this.since = Date.now(); $('by').textContent = 'Accept the cookie question, then close that window.'; return; }
    if (this.seen && (r.ended || r.other)) { this.done = true; desk.ytm('pause'); this.o.events.onStateChange({ data: 0 }); return; }
    if (!r.ready) {
      if (!this.seen && Date.now() - this.since > 25000) { this.done = true; this.o.events.onError(); }
      return;
    }
    if (!this.seen) $('by').textContent = list[at].artist;
    if (this.startAt) { desk.ytm('seek', this.startAt); this.startAt = 0; }
    this.seen = true; this.pos = r.pos; this.dur = r.dur;
    const state = r.playing ? 1 : 2;
    if (state !== this.state) { this.state = state; this.o.events.onStateChange({ data: state }); }
  }
  setVolume(v) { this.volume = v; }
  getPlayerState() { return this.state; }
  pauseVideo() { desk.ytm('pause'); }
  playVideo() { desk.ytm('play'); }
  getDuration() { return this.dur; }
  getCurrentTime() { return this.pos; }
  seekTo(s) { desk.ytm('seek', s); }
  destroy() { this.gone = true; clearInterval(this.timer); desk.ytm('stop'); }
} };
$('body').insertAdjacentHTML('beforebegin', '<div id="stage" hidden></div>');
$('q').insertAdjacentHTML('afterend', `<button id="src-apple" class="src on">${svg('M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z')}Apple</button>
<button id="src-youtube" class="src">${svg('M3 6h18v12H3zM10 9l5 3-5 3z')}YT Music</button>`);
document.head.insertAdjacentHTML('beforeend', `<style>
.src{display:flex;align-items:center;gap:6px;border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:20px;padding:6px 12px}
.src.on{color:var(--bg);background:var(--b)}.src.on:hover{background:var(--b)}
#stage{display:flex;justify-content:center;padding:0 14px 12px}#stage[hidden]{display:none}#stage iframe{border-radius:14px;border:0}
.find{flex-wrap:wrap}body[data-source=youtube] #toast .t::after{content:'YouTube Music'}</style>`);

function showList(label, items) {
  request++; front = label === 'Recently played'; drawPins();
  $('grid').textContent = ''; $('grid').classList.toggle('recent', front);
  $('head').textContent = items.length ? label : front ? 'Search YouTube Music to start listening.' : 'No songs found. Try another search.';
  items.forEach((x, i) => tile(x, () => playList(items, i), 'song'));
}
function playList(items, i) { list = items; fails = 0; armed = true; playAt(i); }

function playAt(i) {
  at = (i + list.length) % list.length;
  const s = list[at];
  if (!onYT()) { desk.music('pause'); active = document.body.dataset.source = 'youtube'; }
  $('name').textContent = $('tname').textContent = s.title;
  $('by').textContent = $('tby').textContent = s.artist;
  $('art').style.background = $('tart').style.background = `center/cover url("${s.art}")`;
  ytHistory = [s, ...ytHistory.filter(h => h.id !== s.id)].slice(0, 20);
  localStorage.ytrecent = JSON.stringify(ytHistory);
  if (!want) toast();
  setModes(shuffled ? 1 : 0, loopMode);
  if (yt) { if (yt.loadVideoById) yt.loadVideoById(s.id); return; }
  $('stage').hidden = false; $('stage').innerHTML = '<div></div>';
  yt = new YTM.Player($('stage').firstChild, { width: 200, height: 200, videoId: s.id, playerVars: { autoplay: 1 }, events: {
    onReady: e => { e.target.setVolume(+$('vol').value); e.target.loadVideoById(list[at].id); },
    onStateChange: e => {
      const playing = e.data === 1;
      if (playing) fails = 0;
      setPlay(playing); $('art').classList.toggle('playing', playing);
      if (e.data === 0) advance(1, true);
    },
    onError: () => {
      $('by').textContent = 'This video can’t play here.';
      if (++fails < 4) setTimeout(() => onYT() && advance(1), 1500);
    } } });
}
function advance(step, ended) {
  if (ended && loopMode === 1) return playAt(at);
  if (shuffled && list.length > 1) return playAt(upcoming());
  if (ended && loopMode === 0 && at === list.length - 1) return;
  playAt(at + step);
}
let plan = null;
function upcoming() {
  if (loopMode === 1) return null;
  if (shuffled && list.length > 1) {
    const key = `${at}/${list.length}`;
    if (!plan || plan.key !== key) plan = { key, i: (at + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length };
    return plan.i;
  }
  return at + 1 < list.length ? at + 1 : loopMode === 2 ? 0 : null;
}
function leaveYouTube() {
  if (yt && yt.destroy) yt.destroy();
  yt = null; $('stage').hidden = true; $('stage').textContent = '';
  active = document.body.dataset.source = 'apple';
}

// The same buttons drive whichever source is playing
const apple = { play: $('play').onclick, next: $('next').onclick, prev: $('prev').onclick, shuf: $('shuf').onclick,
  rep: $('rep').onclick, vol: $('vol').oninput, pos: $('pos').onchange };
$('play').onclick = () => { if (!onYT()) return apple.play(); if (yt && yt.getPlayerState) yt.getPlayerState() === 1 ? yt.pauseVideo() : yt.playVideo(); };
$('next').onclick = () => onYT() ? advance(1) : apple.next();
$('prev').onclick = () => onYT() ? playAt(at - 1) : apple.prev();
$('shuf').onclick = () => { if (!onYT()) return apple.shuf(); shuffled = !shuffled; setModes(shuffled ? 1 : 0, loopMode); };
$('rep').onclick = () => { if (!onYT()) return apple.rep(); loopMode = { 0: 2, 2: 1, 1: 0 }[loopMode]; setModes(shuffled ? 1 : 0, loopMode); };
$('vol').oninput = e => { if (yt && yt.setVolume) yt.setVolume(+e.target.value); apple.vol(e); };
$('pos').onchange = e => { if (!onYT()) return apple.pos(e); if (yt && yt.seekTo) yt.seekTo(e.target.value / 1000 * yt.getDuration(), true); };
setInterval(() => {
  if (!onYT() || !yt || !yt.getDuration) return;
  const d = yt.getDuration(), c = yt.getCurrentTime();
  $('now').textContent = fmt(c); $('dur').textContent = fmt(d);
  if (document.activeElement !== $('pos')) $('pos').value = c / d * 1000 || 0;
}, 500);

// Search and front page for the chosen source
const appleSearch = $('q').onkeydown, appleRecent = recent;
recent = () => tab === 'youtube' ? showList('Recently played', ytHistory) : appleRecent();
$('q').onkeydown = async e => {
  if (tab === 'apple') return appleSearch(e);
  const q = $('q').value.trim();
  if (e.key !== 'Enter' || !q) return;
  const mine = ++request;
  front = false; drawPins(); $('grid').textContent = ''; $('head').textContent = 'Searching YouTube Music…';
  const r = await desk.youtube(q);
  if (mine !== request) return;
  if (r.error) $('head').textContent = r.error; else showList('YouTube Music songs', r.items);
};
function choose(name) {
  tab = localStorage.tab = name;
  for (const n of ['apple', 'youtube']) $('src-' + n).classList.toggle('on', n === name);
  $('home').hidden = $('albums').hidden = name === 'youtube';
  if ($('songs')) $('songs').hidden = name === 'youtube';
  $('q').placeholder = name === 'youtube' ? 'Search YouTube Music or paste a link' : 'Search Apple Music, or paste any link';
}
$('src-apple').onclick = () => { choose('apple'); $('q').value.trim() ? appleSearch({ key: 'Enter' }) : recent(); };
$('src-youtube').onclick = () => { choose('youtube'); $('q').value.trim() ? $('q').onkeydown({ key: 'Enter' }) : recent(); };
choose(localStorage.tab === 'youtube' ? 'youtube' : 'apple');

// Audio only: the video still runs, clipped to an invisible 1px box
document.head.insertAdjacentHTML('beforeend', `<style>#stage:not([hidden]){position:absolute;left:0;bottom:0;width:1px;height:1px;padding:0;overflow:hidden;opacity:0!important;pointer-events:none}</style>`);
document.head.insertAdjacentHTML('beforeend', '<style>.find #q{flex-basis:100%}</style>');

// Pasted links open the song, album or playlist they point to
function readLink(text) {
  const uri = /^spotify:(track):(\w+)$/.exec(text);
  if (uri) return { source: 'spotify', url: `https://open.spotify.com/${uri[1]}/${uri[2]}` };
  let u;
  try { u = new URL(/^https?:/i.test(text) ? text : 'https://' + text); } catch (e) { return null; }
  const host = u.hostname.replace(/^www\./, ''), parts = u.pathname.split('/').filter(Boolean);
  if (host === 'open.spotify.com' || host === 'spotify.link') return { source: 'spotify', url: u.href };
  if (host === 'youtu.be' || /(^|\.)youtube\.com$/.test(host)) {
    const id = host === 'youtu.be' ? parts[0] : u.searchParams.get('v') || (/^(shorts|live|embed)$/.test(parts[0]) ? parts[1] : '');
    return { source: 'youtube', id: /^[\w-]{11}$/.test(id || '') ? id : null };
  }
  if (host === 'music.apple.com') {
    const song = u.searchParams.get('i'), type = parts.find(p => /^(song|album|playlist)$/.test(p));
    const id = song || parts[parts.length - 1];
    return { source: 'apple', kind: song ? 'song' : type, id: type && /^[\w.-]+$/.test(id || '') ? id : null };
  }
  return null;
}
const typed = $('q').onkeydown;
$('q').onkeydown = async e => {
  const q = $('q').value.trim(), link = e.key === 'Enter' && !/\s/.test(q) && readLink(q);
  if (!link) return typed(e);
  if (link.source === 'spotify') return openSpotify(link.url);
  choose(link.source);
  if (!link.id) { request++; $('grid').textContent = ''; $('head').textContent = 'That link doesn’t point to a song, album or playlist I can open.'; return; }
  if (link.source === 'apple') return view('From your link', 'lookup', { kind: link.kind, id: link.id }, (x, i, all) => start({ songs: all.map(s => s.id), startWith: i }));
  const mine = ++request;
  front = false; drawPins(); $('grid').textContent = ''; $('head').textContent = 'Opening link…';
  const item = await desk.ytlink(link.id);
  if (mine === request) showList('From your link', [item]);
};
choose(tab);

// Find a song by name on Apple Music, otherwise on YouTube Music
async function matchByName(wanted) {
  // the same version, give or take how each service writes "remastered" and "featuring"
  const plain = s => tidy(String(s).replace(/\s*[-([]\s*(\d{4}\s*)?remaster(ed)?( \d{4})?[)\]]?/i, '').replace(/\s*[([](feat|ft|with)\b[^)\]]*[)\]]/i, ''));
  const lead = plain(wanted.artist.split(/,| & /)[0]);
  const exact = x => plain(x.title) === plain(wanted.title) && (plain(x.artist).includes(lead) || lead.includes(plain(x.artist)));
  const q = `${wanted.title} ${wanted.artist.split(',')[0]}`;
  const [apple, google] = await Promise.all([desk.music('search', q), desk.youtube(q)]);
  const onApple = (apple.items || []).filter(x => !x.kind || x.kind === 'song'), onYouTube = google.items || [];
  let found = onApple.find(exact), from = 'apple', close = false;
  if (!found && (found = onYouTube.find(exact))) from = 'youtube';
  if (!found) { close = true; found = onApple[0] || onYouTube[0]; from = onApple[0] ? 'apple' : 'youtube'; }
  if (!found) return null;
  return { song: found, from, close, play: () => from === 'apple' ? start({ songs: [found.id] }) : playList([found], 0) };
}

// A Spotify link: the same song on Apple Music, otherwise on YouTube Music
async function openSpotify(url) {
  const mine = ++request;
  const status = text => { $('head').textContent = text; };
  front = false; drawPins(); $('grid').textContent = ''; status('Reading the Spotify link…');
  const wanted = await desk.spotify(url);
  if (mine !== request) return;
  if (wanted.error) return status(wanted.error);
  status(`Looking for ${wanted.title} by ${wanted.artist}…`);
  const match = await matchByName(wanted);
  if (mine !== request) return;
  if (!match) return status(`Couldn’t find ${wanted.title} by ${wanted.artist} on either one.`);
  const { song: found, from, close, play } = match;
  choose(from);
  status(`${close ? 'No exact match, so this is the closest' : 'From your Spotify link'} · ${from === 'apple' ? 'Apple Music' : 'YT Music'}`);
  tile(found, play, 'song');
  await play();
}
