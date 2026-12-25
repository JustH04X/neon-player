// Full-screen mood view: clock, covers, up next and lyrics, in your theme colours
document.body.insertAdjacentHTML('beforeend', `<div id="full" hidden>
<div class="edge"></div><div class="pulse" aria-hidden="true"></div>
<div class="top"><small id="fdate"></small><b id="fclock"></b><div class="fmoods"></div></div>
<div class="fnext"><h3>Up next</h3><div></div></div>
<div class="covers"></div>
<div class="fname"><b></b><span></span></div>
<div class="flyr" aria-live="off"></div>
<div class="fbar"></div></div>`);
const full = $('full'), part = s => full.querySelector(s);
let fs = null; // state while it's open

// Ask for artwork big enough to fill the screen
const big = url => (url || '').replace(/\/\d+x\d+(bb|cc)?(\.\w+)(?=$|\?)/, '/600x600$1$2').replace(/=w\d+-h\d+/, '=w600-h600');
const paint = (el, url) => el.style.backgroundImage = url ? `url("${big(url).replace(/"/g, '%22')}"), url("${url.replace(/"/g, '%22')}")` : '';

const icon = (label, html, fn, cls = '') => { const b = button(cls, '', fn); b.innerHTML = html; b.title = label; b.setAttribute('aria-label', label); return b; };
const fb = {
  src: node('span', 'fsrc'),
  shuf: icon('Shuffle', '', () => $('shuf').click()), prev: icon('Previous', '', () => $('prev').click()),
  play: icon('Play or pause', '', () => $('play').click()), next: icon('Next', '', () => $('next').click()),
  rep: icon('Loop', '', () => $('rep').click()), now: node('span'), pos: node('input'), dur: node('span'),
  like: icon('Save this song', '', () => $('like').click()),
  words: icon('Lyrics', svg('M4 4h16v12H9l-5 4zM8 8h8M8 12h5'), () => { localStorage.fullLyrics = localStorage.fullLyrics === 'off' ? 'on' : 'off'; fs.line = null; }),
  vol: node('input'),
  find: icon('Search', svg('M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4'), () => { show(true); mini(false); $('q').focus(); }),
  set: icon('Settings', svg('M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6'), () => { show(true); mini(false); $('gear').click(); }),
  close: icon('Close full screen (Esc)', svg('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'), () => leaveFull())
};
fb.pos.type = fb.vol.type = 'range'; fb.pos.max = 1000; fb.vol.max = 100;
fb.pos.className = 'fpos'; fb.vol.className = 'fvol';
fb.pos.setAttribute('aria-label', 'Position'); fb.vol.setAttribute('aria-label', 'Volume');
fb.pos.onchange = () => { if (fs?.dur) jumpTo(fb.pos.value / 1000 * fs.dur, fs.dur); fb.pos.blur(); };
fb.vol.oninput = () => { $('vol').value = fb.vol.value; $('vol').dispatchEvent(new Event('input')); };
// the volume slider pops up from a speaker button
const volBox = node('span', 'fvolbox');
volBox.append(icon('Volume', svg('M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11'), () => fb.vol.focus()), fb.vol);
part('.fbar').append(...Object.values(fb).map(el => el === fb.vol ? volBox : el));

function openFull() {
  if (fs) return;
  const from = want;
  show(false);
  fs = { key: '', around: 0, line: null, from };
  part('.covers').textContent = '';
  full.getAnimations().forEach(a => a.cancel()); full.style.pointerEvents = '';
  full.hidden = false;
  if (!still()) {
    full.animate([{ opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1 }], { duration: 550, easing: ease });
    arrive(part('.fbar'), 40, 700); arrive(part('.top'), -30, 700);
  } document.body.classList.add('full');
  if (localStorage.blur !== 'off' && !document.body.classList.contains('game')) { grabbed = true; through = false; desk.grab(true); }
  else { through = true; desk.through(true); }
  desk.fullscreen?.(true);
  const moodRow = part('.fmoods');
  moodRow.textContent = '';
  for (const m of moods.filter(m => m.seeds.length)) moodRow.append(button('', m.name, () => { dj?.mood === m ? stopDJ() : startMood(m); }));
  tickFull();
}
function closeFull() {
  if (!fs) return;
  fs = null; document.body.classList.remove('full');
  desk.fullscreen?.(false);
  if (still()) full.hidden = true;
  else {
    full.style.pointerEvents = 'none';
    const out = full.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.05 }], { duration: 400, easing: 'ease-in', fill: 'forwards' });
    out.onfinish = () => { full.hidden = true; out.cancel(); full.style.pointerEvents = ''; };
  }
  if (grabbed) { grabbed = false; desk.grab(false); }
  through = true; desk.through(true);
}
const leaveFull = () => { const back = fs?.from; closeFull(); if (back) show(true); };
// Anything that brings up or puts away the small player leaves full screen first
const showBeforeFull = show;
show = v => { closeFull(); showBeforeFull(v); };
addEventListener('keydown', e => { if (fs && e.key === 'Escape') { e.stopImmediatePropagation(); leaveFull(); } }, true);

// The songs either side of this one, and what's coming
async function around() {
  if (onYT()) {
    const coming = shuffled ? [upcoming()].filter(i => i !== null) : list.map((_, i) => i).slice(at + 1, at + 9);
    return { before: [at - 2, at - 1].filter(i => i >= 0).map(i => ({ ...list[i], go: () => playAt(i) })),
      after: coming.map(i => ({ ...list[i], go: () => playAt(i) })) };
  }
  const r = await desk.music('queue'), go = x => () => desk.music('jump', x.index);
  return { before: (r.before || []).map(x => ({ ...x, go: go(x) })), after: (r.items || []).slice(0, 8).map(x => ({ ...x, go: go(x) })) };
}
// Fade and lift something into place
const still = () => document.body.classList.contains('game') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = 'cubic-bezier(.22,.8,.2,1)';
const arrive = (el, y = 10, ms = 450) => { if (!still()) el.animate([{ opacity: 0, translate: `0 ${y}px` }, { opacity: 1, translate: '0 0' }], { duration: ms, easing: ease }); };
// Covers are kept and moved, so a new song slides the whole row along
function drawCovers(now, near) {
  const row = part('.covers'), before = near.before.slice(-2);
  const want_ = [...before.map((x, i) => [x, i - before.length]), [now, 0], ...near.after.slice(0, 2).map((x, i) => [x, i + 1])];
  const old = [...row.children].filter(c => !c.leaving), kept = new Set(), back = old.some(c => c.place < 0 && c.song === songKey(now));
  for (const [x, place] of want_) {
    const song = songKey(x);
    let c = old.find(o => o.song === song && !kept.has(o));
    if (!c) {
      c = button('', '', () => c.go?.()); c.song = song;
      // a new one comes in from whichever end the row is moving from
      c.className = old.length ? `p${back ? -3 : 3}` : `p${place}`;
      row.append(c); void c.offsetWidth;
    }
    kept.add(c); c.go = x.go; c.place = place; c.className = `p${place}`; paint(c, x.art);
    c.setAttribute('aria-label', place ? `Play ${x.title}` : x.title);
  }
  for (const c of old) if (!kept.has(c)) {
    c.leaving = true; c.go = null; c.className = `p${c.place > 0 ? 3 : -3}`;
    setTimeout(() => c.remove(), 600);
  }
}
function drawNext(near) {
  const next = part('.fnext div');
  next.textContent = '';
  part('.fnext').hidden = !near.after.length;
  for (const x of near.after.slice(0, 7)) {
    const b = button('', '', x.go), art = node('i'), words = node('span');
    paint(art, x.art); words.append(node('b', '', x.title), node('small', '', x.artist));
    b.append(art, words); next.append(b);
  }
}
async function words(key, s) {
  let r = lyricCache.get(key);
  if (!r) { r = await desk.lyrics({ title: s.title, artist: s.artist, dur: s.dur }); if (!r.error) lyricCache.set(key, r); }
  if (fs?.key === key) { fs.why = r.error || (r.instrumental ? 'Instrumental' : 'No timed lyrics for this one'); fs.lines = readLines(r.synced); fs.line = null; fs.offset = stored('lyricOffsets', {})[key] || 0; }
}

async function tickFull() {
  const run = fs;
  if (!run || run.busy) return;
  run.busy = true;
  try {
    const d = new Date();
    $('fclock').textContent = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    $('fdate').textContent = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    for (const id of ['play', 'shuf', 'prev', 'next', 'rep', 'like']) {
      if (fb[id].innerHTML !== $(id).innerHTML) fb[id].innerHTML = $(id).innerHTML;
      fb[id].className = $(id).className;
    }
    const source = onYT() ? 'YT Music' : 'Apple';
    if (fb.src.dataset.of !== source) {
      fb.src.dataset.of = source; fb.src.title = source; fb.src.setAttribute('aria-label', source);
      fb.src.innerHTML = svg(onYT() ? 'M3 6h18v12H3zM10 9l5 3-5 3z' : 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z');
    }
    fb.words.classList.toggle('on', localStorage.fullLyrics !== 'off');
    if (document.activeElement !== fb.vol) fb.vol.value = $('vol').value;
    part('.fmoods').querySelectorAll('button').forEach(b => b.classList.toggle('on', dj?.mood.name === b.textContent));

    const s = await playingNow();
    if (fs !== run) return;
    if (!s) { part('.fname b').textContent = 'Nothing playing'; part('.fname span').textContent = 'Search for a song or pick a mood'; part('.flyr').textContent = ''; return; }
    run.dur = s.dur;
    fb.now.textContent = fmt(s.pos); fb.dur.textContent = fmt(s.dur);
    if (document.activeElement !== fb.pos) fb.pos.value = s.pos / s.dur * 1000 || 0;
    fb.pos.style.setProperty('--at', `${fb.pos.value / 10}%`);
    const art = onYT() ? list[at].art : s.art, key = songKey(s);
    if (key !== run.key && s.dur > 0) {
      Object.assign(run, { key, lines: [], line: null, around: 0, why: 'Looking for lyrics…' });
      part('.fname b').textContent = s.title; part('.fname span').textContent = s.artist;
      arrive(part('.fname'), 12);
      words(key, s);
    }
    // the queue can change under us (the DJ adds to it, you shuffle), so look again now and then
    if (key === run.key && Date.now() - run.around > 4000) {
      run.around = Date.now();
      const near = await around();
      const same = JSON.stringify([art, near.before, near.after]);
      if (fs === run && same !== run.drawn) {
        run.drawn = same; drawCovers({ title: s.title, artist: s.artist, art }, near); drawNext(near);
        const order = near.after.map(songKey).join();
        if (order !== run.order) { run.order = order; arrive(part('.fnext div')); }
      }
    }
    part('.covers .p0')?.classList.toggle('playing', !!s.playing);
    let i = -1;
    while (i + 1 < run.lines?.length && run.lines[i + 1].t <= s.pos + run.offset + .2) i++;
    const showWords = localStorage.fullLyrics !== 'off' && run.lines?.length;
    const off = localStorage.fullLyrics === 'off', tag = showWords ? i : off ? 'none' : run.why;
    if (tag !== run.line) {
      run.line = tag;
      part('.flyr').replaceChildren(...showWords ? [0, 1, 2].map(n => node('p', '', i + n < 0 ? '♪' : run.lines[i + n]?.words ?? '')) : off ? [] : [node('p', 'why', run.why || '')]);
      arrive(part('.flyr'), 14, 350);
    }
  } finally { run.busy = false; }
}
setInterval(tickFull, 300);

$('fold').insertAdjacentHTML('beforebegin', `<button id="fullbtn" aria-label="Full screen view" title="Full screen view">${svg('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5')}</button>`);
$('fullbtn').onclick = openFull;
ACTIONS.full = 'Full screen view'; binds.full = binds.full || ''; drawKeys(); apply();
desk.onAction(a => { if (a === 'full') fs ? leaveFull() : openFull(); });

document.head.insertAdjacentHTML('beforeend', `<style>
body.full #toast{display:none}body.full #say{z-index:60}
#full{position:fixed;inset:0;z-index:40;overflow:hidden;color:#fff;font-size:1.5vh}#full[hidden]{display:none}
/* a slim outline in the player's colours, pulsing like it does */
#full .edge,#full>.pulse{position:absolute;inset:0;pointer-events:none;border-radius:21px;z-index:5}
#full .edge{border:calc(1.5px + var(--glow) * .012px) solid color-mix(in srgb,var(--ra) calc(var(--glow) * .45%),#fff6f0);
  box-shadow:inset 0 0 calc(var(--glow) * .1px) var(--ra),inset 0 0 calc(var(--glow) * .24px) var(--ra)}
#full>.pulse{display:block;animation:throb .6s ease-in-out infinite alternate;
  box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--a) 55%,#fff),inset 0 0 12px 2px var(--a),inset 0 0 26px 2px color-mix(in srgb,var(--a) 35%,transparent)}
body.viz.live #full>.pulse{animation:none}body.game #full>.pulse{display:none}

#full .top{position:absolute;top:3vh;left:0;right:0;display:flex;flex-direction:column;align-items:center;pointer-events:none}
#fdate{font-size:1.5vh;font-weight:600;text-shadow:0 1px 4px #000,0 0 12px #000}
#fclock{font:600 11vh/1.05 Bahnschrift,'DIN Alternate','Roboto Condensed','Arial Narrow',sans-serif;font-stretch:condensed;font-variant-numeric:tabular-nums;
  background:linear-gradient(165deg,#fff 0%,color-mix(in srgb,var(--b) 70%,#fff) 45%,color-mix(in srgb,var(--a) 70%,#fff) 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 1px 3px #000a) drop-shadow(0 4px 14px #0006)}
.fmoods{position:absolute;top:0;right:2vw;display:flex;gap:.8vh;pointer-events:auto}
.fmoods button{padding:.5vh 1.4vh;border-radius:5vh;border:1px solid #ffffff30;background:#120d1ecc;font-size:1.3vh}.fmoods button.on{background:var(--b);color:var(--bg);font-weight:700}

.covers{position:absolute;left:50%;top:66%;perspective:90vh}
.covers button{position:absolute;width:15vh;height:15vh;margin:-7.5vh;padding:0;border-radius:1.4vh;border:1px solid #ffffff55;background:center/cover;box-shadow:0 1vh 2.5vh #0009}
.covers .p0{z-index:3}.covers .p0.playing{box-shadow:0 1vh 2.5vh #0009,0 0 2.5vh color-mix(in srgb,var(--ra) 55%,transparent)}
.covers .p-1,.covers .p1{z-index:2;filter:brightness(.65)}.covers .p-2,.covers .p2{z-index:1;filter:brightness(.45)}
.covers .p-1{transform:translateX(-10vh) scale(.88) rotateY(24deg)}.covers .p1{transform:translateX(10vh) scale(.88) rotateY(-24deg)}
.covers .p-2{transform:translateX(-15.5vh) scale(.76) rotateY(28deg)}.covers .p2{transform:translateX(15.5vh) scale(.76) rotateY(-28deg)}
.covers button:not(.p0):hover{filter:brightness(.95)}
.covers button{transition:transform .55s cubic-bezier(.22,.8,.2,1),filter .55s,opacity .55s,box-shadow .55s}
.covers .p-3,.covers .p3{opacity:0;z-index:0;pointer-events:none}
.covers .p-3{transform:translateX(-21vh) scale(.62) rotateY(32deg)}.covers .p3{transform:translateX(21vh) scale(.62) rotateY(-32deg)}
body.game .covers button{transition:none}
.fname{position:absolute;top:calc(66% + 9vh);left:0;right:0;text-align:center;pointer-events:none;text-shadow:0 1px 4px #000,0 0 12px #000}
.fname b{display:block;font-size:2vh}.fname span{font-size:1.4vh;opacity:.85}

.fnext{position:absolute;left:2vw;top:34vh;width:24vh;max-height:40vh;overflow:hidden;padding:1.2vh 1vh;border-radius:1.6vh;
  background:#120d1ebd;border:1px solid #ffffff30;box-shadow:0 1vh 3vh #0006;transform:perspective(80vh) rotateY(10deg)}
.fnext[hidden]{display:none}.fnext h3{margin:0 0 .6vh;font-size:1.4vh}
.fnext button{display:flex;gap:1vh;align-items:center;width:100%;text-align:left;padding:.35vh;border-radius:.8vh}.fnext button:hover{background:#ffffff1f}
.fnext i{flex:none;width:3.2vh;height:3.2vh;border-radius:.6vh;background:#fff2 center/cover}.fnext span{min-width:0}
.fnext b,.fnext small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:1.2vh}.fnext small{font-weight:400;opacity:.7;font-size:1.05vh}

.flyr{position:absolute;right:2vw;width:30vh;top:56%;pointer-events:none;text-shadow:0 1px 4px #000,0 0 12px #000}
.flyr p{margin:0 0 1.4vh;font-size:1.6vh;font-weight:700;line-height:1.3;opacity:.6}
.flyr p:first-child{opacity:1;font-size:1.9vh}.flyr p:last-child{opacity:.4}.flyr p.why{font-size:1.3vh;opacity:.7}

.fbar{position:absolute;bottom:3vh;left:50%;translate:-50% 0;display:flex;align-items:center;gap:.6vh;height:4.4vh;padding:0 1.2vh;border-radius:5vh;white-space:nowrap;
  background:#120d1ed1;border:1px solid #ffffff38;box-shadow:0 1vh 2.5vh #0007}
.fbar button{display:grid;place-items:center;padding:.6vh;border-radius:50%;background:none}.fbar button:hover{background:#ffffff24}
.fbar button.on{background:#ffffff2b}
.fbar svg{width:1.7vh;height:1.7vh}
.fsrc{display:grid;place-items:center;width:2.6vh;height:2.6vh;border-radius:50%;background:var(--b);color:var(--bg)}.fsrc svg{width:1.5vh;height:1.5vh}
.fbar>span:not([class]){font-size:1.2vh;font-variant-numeric:tabular-nums}
.fbar input[type=range]{-webkit-appearance:none;appearance:none;height:.5vh;border-radius:1vh;background:#ffffff40;margin:0}
.fbar input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:1.3vh;height:1.3vh;border-radius:50%;background:#fff;box-shadow:0 0 .6vh #0006}
.fbar .fpos{width:24vh;flex:none;background:linear-gradient(90deg,var(--ra) var(--at,0%),#ffffff40 var(--at,0%))!important}
.fvolbox{position:relative;display:flex}
.fvolbox .fvol{position:absolute;bottom:calc(100% + .8vh);left:50%;translate:-50% 0;width:11vh!important;opacity:0;pointer-events:none;background:#000a;border:.5vh solid #000a;height:1.5vh}
.fvolbox:hover .fvol,.fvolbox:focus-within .fvol{opacity:1;pointer-events:auto}
.fvolbox::before{content:'';position:absolute;left:-2vh;right:-2vh;bottom:100%;height:1vh}
@media (max-aspect-ratio:3/2){.fnext,.flyr{display:none}}</style>`);
