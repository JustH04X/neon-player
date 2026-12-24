// Lyrics that follow the song. Timed lines come from LRCLIB, a free community lyrics library.
const lyricCache = new Map();
let lyric = null; // the lyrics view while it's open
const readLines = text => (text || '').split('\n').flatMap(row => {
  const words = row.replace(/\[\d+:\d+(\.\d+)?\]/g, '').trim();
  return [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)].map(m => ({ t: +m[1] * 60 + +m[2], words }));
}).sort((a, b) => a.t - b.t);

async function playingNow() {
  if (onYT()) {
    const s = list[at];
    return s && yt?.getCurrentTime ? { title: s.title, artist: s.artist, pos: yt.getCurrentTime() || 0, dur: yt.getDuration() || 0, playing: yt.getPlayerState() === 1 } : null;
  }
  const s = await desk.music('state');
  return s && s.title ? s : null;
}
const jumpTo = (t, dur) => onYT() ? yt.seekTo(t, true) : dur && desk.music('seek', t / dur);

function showLyrics() {
  openPanel(); armed = false;
  const el = panel('lyr'), head = node('div', 'lhead'), title = node('b'), note = node('small', 'hint'), body = node('div', 'lines');
  const bar = node('div', 'lbar');
  const view = lyric = { el, title, note, body, key: '', lines: [], now: -1, held: 0 };
  const nudge = by => { if (!view.key) return; const o = stored('lyricOffsets', {}); o[view.key] = by ? (o[view.key] || 0) + by : 0; localStorage.lyricOffsets = JSON.stringify(o); view.offset = o[view.key]; view.now = -1; };
  const keep = node('label'), box = node('input');
  box.type = 'checkbox'; box.checked = localStorage.lyricKeep !== 'off';
  box.onchange = () => localStorage.lyricKeep = box.checked ? 'on' : 'off';
  keep.append(box, ' Stay on screen');
  view.timing = node('span', 'timing');
  view.timing.append(button('', 'Earlier', () => nudge(.5)), button('', 'Later', () => nudge(-.5)), button('', 'Reset', () => nudge(0)));
  view.timing.hidden = true;
  bar.append(keep, view.timing);
  head.append(title, note);
  el.append(head, bar, body);
  el.addEventListener('wheel', () => view.held = Date.now());
  title.textContent = 'Lyrics'; note.textContent = 'Play a song to see its lyrics.';
  follow();
}

async function load(view, s) {
  view.lines = []; view.now = -1; view.body.textContent = ''; view.timing.hidden = true;
  view.title.textContent = s.title; view.note.textContent = 'Looking for lyrics…';
  const key = view.key;
  view.offset = stored('lyricOffsets', {})[key] || 0;
  let r = lyricCache.get(key);
  if (!r) {
    r = await desk.lyrics({ title: s.title, artist: s.artist, dur: s.dur });
    if (!r.error) lyricCache.set(key, r);
  }
  if (view.key !== key || !view.el.isConnected) return;
  view.lines = readLines(r.synced);
  view.note.textContent = r.error || (r.instrumental ? 'This one’s instrumental.' : view.lines.length ? `${s.artist} · click a line to jump there${r.off ? ' · timing may be off for this version' : ''}`
    : r.plain ? `${s.artist} · no timed lyrics for this one, so it won’t scroll` : 'No lyrics found for this song.');
  view.timing.hidden = !view.lines.length;
  view.dur = s.dur;
  if (view.lines.length) view.body.append(...view.lines.map(l => button('line', l.words || '♪', () => { view.held = 0; jumpTo(Math.max(0, l.t - view.offset), view.dur); })));
  else if (r.plain) view.body.append(...r.plain.split('\n').map(words => node('p', '', words)));
  $('grid').scrollTop = 0;
}

async function follow() {
  const view = lyric;
  if (!view || view.busy) return;
  if (!view.el.isConnected) { lyric = null; return; }
  view.busy = true;
  try {
    const s = await playingNow();
    // The song's length arrives a moment after its name, and matching needs both
    const ready = s && s.dur > 0;
    view.el.classList.toggle('keep', !!(ready && s.playing && localStorage.lyricKeep !== 'off'));
    if (!ready) return;
    const key = songKey(s);
    if (key !== view.key) { view.key = key; view.held = 0; load(view, s); return; }
    view.dur = s.dur;
    if (!view.lines.length || !want) return;
    const at_ = s.pos + view.offset;
    let i = -1;
    while (i + 1 < view.lines.length && view.lines[i + 1].t <= at_ + .2) i++;
    if (i === view.now && Date.now() - view.scrolled < 4000) return;
    const rows = view.body.children;
    rows[view.now]?.classList.remove('on');
    view.now = i; view.scrolled = Date.now();
    rows[i]?.classList.add('on');
    // leave it alone for a few seconds if you're scrolling through yourself
    if (rows[i] && Date.now() - view.held > 4000) {
      const g = $('grid'), a = rows[i].getBoundingClientRect(), b = g.getBoundingClientRect(), scale = b.height / g.offsetHeight || 1;
      g.scrollBy({ top: (a.top + a.height / 2 - b.top - b.height / 2) / scale, behavior: 'smooth' });
    }
  } finally { view.busy = false; }
}
setInterval(follow, 300);

// on the main bar, so it's there without opening search. Pressing it again closes the lyrics.
$('fold').insertAdjacentHTML('beforebegin', `<button id="lyricsbtn" aria-label="Lyrics" title="Lyrics">${svg('M4 4h16v12H9l-5 4zM8 8h8M8 12h5')}</button>`);
$('lyricsbtn').onclick = () => {
  if ($('settings').hidden && !$('p').classList.contains('min') && $('grid').querySelector('.lyr')) return mini(true);
  showLyrics();
};
ACTIONS.lyrics = 'Lyrics'; binds.lyrics = binds.lyrics || ''; drawKeys(); apply();
desk.onAction(a => { if (a === 'lyrics') { if (!want) show(true); showLyrics(); } });

document.head.insertAdjacentHTML('beforeend', `<style>
.lyr{grid-column:1/-1;display:flex;flex-direction:column;gap:6px;padding:0 6px;min-height:45vh}
.lhead b{display:block;font-size:15px}.lhead .hint{margin-top:2px}
.lbar{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;opacity:.75}
.lbar .timing button{font-size:11px;padding:3px 10px;margin-left:4px;border-radius:20px;border:1px solid #ffffff30}.lbar .timing[hidden]{display:none}
.lines{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:6px 0 30vh}.lines p{margin:0;min-height:8px;font-size:14px;line-height:1.5}
.lines .line{text-align:left;font-size:18px;font-weight:700;line-height:1.35;opacity:.35;padding:4px 6px;border-radius:8px;transition:opacity .25s,color .25s}
.lines .line:hover{opacity:.7}.lines .line.on{opacity:1;color:var(--b);text-shadow:0 0 14px color-mix(in srgb,var(--b) 50%,transparent)}</style>`);
