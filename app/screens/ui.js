const svg = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const I = { prev: 'M18 6l-8 6 8 6zM6 6v12', next: 'M6 6l8 6-8 6zM18 6v12', shuf: 'M3 7h4l10 10h4M3 17h4L17 7h4M18 4l3 3-3 3M18 14l3 3-3 3',
  fold: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', gear: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4', hide: 'M5 12h14', quit: 'M12 3v9M7 6a8 8 0 1010 0' };
$('hide').insertAdjacentHTML('beforebegin', '<button id="gear" aria-label="Settings"></button>');
for (const [id, d] of Object.entries(I)) $(id).innerHTML = svg(d);
$('vol').previousElementSibling.innerHTML = svg('M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6');
setPlay(false);

const THEMES = { Miami: ['#2a0f52', '#ff2fb9', '#22e6ff'], Midnight: ['#0d1330', '#5b6cff', '#9ad0ff'], Sunset: ['#3b1220', '#ff5e62', '#ffc15e'],
  Ocean: ['#04242c', '#00b3a4', '#6fe7ff'], Matcha: ['#17251a', '#6fbf73', '#e3f2a6'], Mono: ['#141416', '#8a8a93', '#ffffff'],
  Album: ['#2b1b2e', '#e08a5a', '#ffd9c2'], Smoke: ['#1d171f', '#7a2e6e', '#f4eef8'], 'Cream neon': ['#2a1c24', '#f1c9b4', '#fff0e6'], 'Vice City': ['#3a2360', '#d9548c', '#ffb277'] };
function theme(name) {
  const [bg, a, b] = THEMES[name] || THEMES.Miami, s = document.documentElement.style;
  s.setProperty('--rbg', bg); s.setProperty('--ra', a); s.setProperty('--rb', b); localStorage.theme = name;
  document.documentElement.dataset.look = name;
  if (name === 'Album') setTimeout(tint);
  document.querySelectorAll('.sw').forEach(x => x.classList.toggle('sel', x.dataset.t === name));
}
document.head.insertAdjacentHTML('beforeend', `<style>
.p,#toast.show{background-color:color-mix(in srgb,var(--bg) 84%,transparent)!important;border-color:color-mix(in srgb,var(--a) 30%,transparent)}
.p{box-shadow:inset 60px 50px 90px -60px var(--a),inset -60px -50px 90px -60px var(--b),0 10px 30px #0007}
.p.off{background-color:transparent!important;box-shadow:none}
#toast.show{box-shadow:inset 40px 30px 60px -40px var(--a)}
.ring rect,#toast .ring rect{stroke:var(--a);filter:none;opacity:.6}
.art,.playing{border-radius:12px!important;animation:none!important}
.bar{gap:4px}.bar .t{margin:0 8px}.bar button{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;padding:0}
button:hover{background:color-mix(in srgb,var(--a) 22%,transparent)}
#play{background:var(--b);color:var(--bg);text-shadow:none;width:40px;height:40px}#play:hover{background:var(--b);filter:brightness(1.1)}
.on{color:var(--b)}input[type=range]{accent-color:var(--a)}.find{border-color:color-mix(in srgb,var(--a) 25%,transparent)}
.find>:first-child:not(input){display:none}#home,#latest,#settings .btn{border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:20px;padding:6px 14px}
#quit{position:relative}#quit.hold{background:conic-gradient(var(--a) calc(var(--p)*1turn),#ffffff18 0);font-weight:700}
#settings{padding:4px 16px 16px;display:grid;gap:12px}#settings[hidden]{display:none}#settings h2{margin:4px 0 0}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.key{margin-bottom:4px;display:flex;justify-content:space-between;align-items:center}
.sw{display:flex;align-items:center;gap:6px}.sw i{width:18px;height:18px;border-radius:50%}.sw.sel{outline:2px solid var(--b)}
</style>`);

$('body').insertAdjacentHTML('beforebegin', `<div id="settings" hidden><h2>Theme</h2><div class="row" id="themes"></div>
<h2>Shortcuts</h2><div id="keys"></div><div id="note">Click a shortcut, then press the new keys. Backspace clears it.</div>
<h2>Window and account</h2><div class="row" id="tools"></div></div>`);
for (const id of ['lock', 'dock', 'signin', 'reload']) { $(id).classList.add('btn'); $('tools').append($(id)); }
for (const [name, [bg, a, b]] of Object.entries(THEMES)) {
  const el = document.createElement('button'); el.className = 'btn sw'; el.dataset.t = name;
  el.innerHTML = `<i style="background:linear-gradient(135deg,${a},${bg},${b})"></i>${name}`;
  el.onclick = () => theme(name); $('themes').append(el);
}
theme(localStorage.theme);

$('gear').onclick = () => { $('settings').hidden = !$('settings').hidden; if (!$('settings').hidden) mini(true); else stopRecording(); };
const openSearch = $('fold').onclick;
$('fold').onclick = () => { $('settings').hidden = true; stopRecording(); openSearch(); $('fold').innerHTML = svg(I.fold); };

// Shortcuts
const ACTIONS = { show: 'Show or hide player', toggle: 'Play or pause', next: 'Next song', prev: 'Previous song', search: 'Open search' };
let binds = { show: 'Control+Alt+M', toggle: '', next: '', prev: '', search: '', ...JSON.parse(localStorage.binds || '{}') };
let recording = null;
function drawKeys() {
  $('keys').textContent = '';
  for (const [id, label] of Object.entries(ACTIONS)) {
    const row = document.createElement('div'), b = document.createElement('button');
    row.className = 'key'; row.textContent = label; b.className = 'btn';
    b.textContent = recording === id ? 'Press keys…' : (binds[id].replace('Control', 'Ctrl').replaceAll('+', ' + ') || 'Not set');
    b.onclick = () => { recording = id; desk.keys({}); drawKeys(); };
    row.append(b); $('keys').append(row);
  }
}
async function apply() {
  localStorage.binds = JSON.stringify(binds); drawKeys();
  const failed = await desk.keys(binds);
  $('note').textContent = failed.length ? `Already used by another app: ${failed.map(f => ACTIONS[f]).join(', ')}. Pick different keys.` : 'Click a shortcut, then press the new keys. Backspace clears it.';
}
function stopRecording() { if (recording) { recording = null; apply(); } }
addEventListener('keydown', e => {
  if (!recording) { if (e.target.id !== 'q' && !e.target.closest?.('#starmap,#roompanel,#joinrow')) e.stopPropagation(); return; }
  e.preventDefault(); e.stopPropagation();
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
  if (e.key !== 'Escape') {
    const key = e.code.replace(/^(Key|Digit|Arrow)/, '');
    const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
    if (e.key === 'Backspace') binds[recording] = '';
    else if (!mods.length && !/^F\d+$/.test(key)) { $('note').textContent = 'Add Ctrl, Alt or Shift, or use an F key.'; return; }
    else { for (const id in binds) if (binds[id] === [...mods, key].join('+')) binds[id] = ''; binds[recording] = [...mods, key].join('+'); }
  }
  stopRecording();
}, true);
desk.onAction(a => {
  if (a === 'show') show(!want);
  else if (a === 'search') { show(true); if ($('p').classList.contains('min')) $('fold').click(); }
  else $({ toggle: 'play', next: 'next', prev: 'prev' }[a])?.click();
});
apply();

// Hold to quit
let timer;
const release = () => { clearInterval(timer); $('quit').classList.remove('hold'); $('quit').innerHTML = svg(I.quit); };
$('quit').onclick = null;
$('quit').title = 'Hold for 3 seconds to quit';
$('quit').onpointerdown = () => {
  const start = Date.now(); $('quit').classList.add('hold');
  const tick = () => { const t = (Date.now() - start) / 3000; if (t >= 1) { clearInterval(timer); desk.quit(); return; }
    $('quit').style.setProperty('--p', t); $('quit').textContent = Math.ceil(3 - t * 3); };
  tick(); timer = setInterval(tick, 50);
};
$('quit').onpointerup = $('quit').onpointerleave = $('quit').onpointercancel = release;

// Free the album art when the library has been closed
new MutationObserver(() => { if ($('p').classList.contains('min')) setTimeout(() => {
  if ($('p').classList.contains('min')) $('grid').textContent = ''; }, 400);
}).observe($('p'), { attributes: true, attributeFilter: ['class'] });

// Looks taken from the clip: a smoky panel, a glowing cream outline, and colours that follow the cover
document.head.insertAdjacentHTML('beforeend', `<style>
[data-look=Smoke] .p{box-shadow:inset 0 -160px 120px -90px var(--a),0 10px 30px #0007;border-color:#ffffff40}
[data-look=Smoke] .ring rect{stroke:#fff;opacity:.35}
[data-look="Cream neon"] .ring rect{opacity:1;stroke-width:2px;filter:drop-shadow(0 0 5px var(--a))}
#toast .t::after{content:'Apple Music';display:block;font-size:11px;opacity:.55}</style>`);
function tint() {
  const url = $('art').style.background.match(/url\("?([^")]+)/)?.[1];
  if (!url || localStorage.theme !== 'Album') return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const c = document.createElement('canvas').getContext('2d');
    c.drawImage(img, 0, 0, 8, 8);
    const d = c.getImageData(0, 0, 8, 8).data, px = [];
    for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
    const vivid = p => Math.max(...p) - Math.min(...p);
    const a = px.reduce((x, y) => vivid(y) > vivid(x) ? y : x);
    const avg = [0, 1, 2].map(i => px.reduce((n, p) => n + p[i], 0) / px.length);
    const s = document.documentElement.style, rgb = p => `rgb(${p.map(Math.round)})`;
    s.setProperty('--ra', rgb(a));
    s.setProperty('--rb', rgb(a.map(v => v + (255 - v) * .65)));
    s.setProperty('--rbg', rgb(avg.map(v => v * .28)));
  };
  img.src = url;
}
new MutationObserver(tint).observe($('art'), { attributes: true, attributeFilter: ['style'] });

// Softer gradient, plus sliders for colour strength and see-through
document.head.insertAdjacentHTML('beforeend', `<style>
:root{--a:color-mix(in srgb,var(--ra) var(--sat),#8b8791);--b:color-mix(in srgb,var(--rb) var(--sat),#e6e3ea);--bg:color-mix(in srgb,var(--rbg) var(--sat),#19181d)}
.p,#toast.show{background-color:color-mix(in srgb,var(--bg) var(--solid),transparent)!important;box-shadow:0 10px 30px #0006!important}
.p.off{box-shadow:none!important}
.p,#toast{isolation:isolate;z-index:1}
.p::before,#toast::before{content:'';position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;transition:opacity .3s;
  opacity:1;background:linear-gradient(160deg,color-mix(in srgb,var(--ra) 30%,transparent),color-mix(in srgb,var(--ra) 14%,transparent) 35%,transparent 60%,color-mix(in srgb,var(--rb) 7%,transparent) 80%,color-mix(in srgb,var(--rb) 16%,transparent))}
.p.off::before,#toast:not(.show)::before{opacity:0}
#looks label{display:flex;align-items:center;gap:12px}#looks span{width:110px}</style>`);
$('themes').insertAdjacentHTML('afterend', `<div id="looks">
<label><span>Colour</span><input type="range" id="sat" min="0" max="100" aria-label="Colour strength"></label>
<label><span>Solidness</span><input type="range" id="solid" min="30" max="100" aria-label="How solid the background is"></label></div>`);
for (const [id, start] of [['sat', 50], ['solid', 80]]) {
  const set = v => { document.documentElement.style.setProperty('--' + id, v + '%'); localStorage[id] = v; };
  $(id).value = localStorage[id] ?? start; set($(id).value);
  $(id).oninput = e => set(e.target.value);
}

// Hide: contents fade first, leaving the outline, which then traces away (as in the clip).
// The outline is two halves from the top centre, so they retract evenly from the bottom.
const ring = $('p').querySelector('.ring');
ring.innerHTML = '<path pathLength="1"/><path pathLength="1"/>';
new ResizeObserver(() => {
  const w = $('p').clientWidth, h = $('p').clientHeight, r = 20, mid = w / 2;
  const [right, left] = ring.children;
  right.setAttribute('d', `M${mid} 1H${w - 1 - r}a${r} ${r} 0 0 1 ${r} ${r}V${h - 1 - r}a${r} ${r} 0 0 1 ${-r} ${r}H${mid}`);
  left.setAttribute('d', `M${mid} 1H${1 + r}a${r} ${r} 0 0 0 ${-r} ${r}V${h - 1 - r}a${r} ${r} 0 0 0 ${r} ${r}H${mid}`);
}).observe($('p'));
document.head.insertAdjacentHTML('beforeend', `<style>
#p .ring path{fill:none;stroke:color-mix(in srgb,var(--a) 45%,#fff3ea);stroke-width:1.8px;stroke-dasharray:1 1;stroke-dashoffset:0;opacity:.45;
  transition:stroke-dashoffset .7s cubic-bezier(.45,0,.25,1),opacity .4s .7s}
#p.p{border-color:transparent;transition:background-color .35s .45s,box-shadow .35s .45s,visibility 0s}
#p.p::before{transition:opacity .35s .45s}
#p.p>:not(.ring){transition:grid-template-rows .32s cubic-bezier(.4,0,.2,1),opacity .35s .5s,visibility .32s}
#p.off{visibility:hidden;background-color:transparent!important;box-shadow:none!important;
  transition:background-color .35s,box-shadow .35s,visibility 0s 1.3s}
#p.off>:not(.ring){opacity:0;transition:opacity .3s}
#p.off::before{opacity:0;transition:opacity .35s}
#p.off .ring path{opacity:1;stroke-dashoffset:1;transition:opacity .25s,stroke-dashoffset .9s .35s cubic-bezier(.45,0,.25,1)}
</style>`);
document.head.insertAdjacentHTML('beforeend', '<style>#q:focus,#q:focus-visible{outline:none}.find:focus-within{box-shadow:inset 0 -2px color-mix(in srgb,var(--a) 70%,transparent)}</style>');

// Small player, auto-hide and resizing
let pinned = false, over = false, last = Date.now();
const baseToast = toast, baseShow = show;
toast = () => { baseToast(); if (pinned) clearTimeout(tt); };
show = v => { if (v) pinned = false; else { $('settings').hidden = true; stopRecording(); } over = false; last = Date.now(); baseShow(v); };
const goSmall = () => {
  if (pinned && !want) { pinned = false; clearTimeout(tt); $('toast').classList.remove('show'); return; }
  pinned = true; if (want) show(false); else toast(); };
$('hide').insertAdjacentHTML('beforebegin', `<button id="small" aria-label="Small player" title="Small player">${svg('M3 5h18v14H3zM13 8h5v4h-5z')}</button>`);
$('small').onclick = goSmall;
ACTIONS.mini = 'Small player'; binds.mini = binds.mini || '';
desk.onAction(a => { if (a === 'mini') goSmall(); else last = Date.now(); });
apply();
$('lock').addEventListener('click', () => { if (!unlocked && pinned) toast(); });

$('looks').insertAdjacentHTML('beforeend', `<label><span>Auto-hide after</span><select id="idle" class="btn">
<option value="0">Never</option><option value="5">5 seconds</option><option value="10">10 seconds</option><option value="15">15 seconds</option>
<option value="30">30 seconds</option><option value="60">1 minute</option><option value="300">5 minutes</option></select></label>`);
$('idle').value = localStorage.idle ?? '15';
$('idle').onchange = e => { localStorage.idle = e.target.value; last = Date.now(); };
for (const type of ['pointerdown', 'pointerup', 'keydown', 'wheel', 'input', 'scroll']) addEventListener(type, () => last = Date.now(), true);
// Typing, scrolling or using a menu means you're still busy with it, wherever the mouse has drifted
for (const type of ['keydown', 'wheel', 'input', 'contextmenu']) addEventListener(type, () => { armed = false; clearTimeout(leaving); leaving = null; }, true);
const inField = () => document.hasFocus() && !!document.activeElement?.matches('#p input:not([type=range],[type=checkbox]), #p select');
const inMenu = () => !!document.querySelector('#menu:not([hidden]),.more:not([hidden])');
addEventListener('mousemove', e => { over = !!e.target.closest('#p'); if (over) last = Date.now(); });
setInterval(async () => {
  if (desk.cursor && want) {
    const c = await desk.cursor(), r = $('p').getBoundingClientRect();
    over = c.x >= r.left && c.x <= r.right && c.y >= r.top && c.y <= r.bottom;
    if (over) last = Date.now();
  }
  const secs = +$('idle').value;
  if (secs && want && !over && !unlocked && !drag && $('settings').hidden && !inMenu() && !document.querySelector('.lyr.keep') && Date.now() - last > (inField() ? Math.max(secs, 60) : secs) * 1000) show(false);
}, 500);

const sizes = {};
function resize(id, s) {
  const el = $(id), r = el.getBoundingClientRect();
  sizes[id] = s = Math.min(1.6, Math.max(.6, s));
  el.style.scale = s;
  if (id === 'p') $('grid').style.maxHeight = 55 / s + 'vh';
  el.style.left = Math.max(0, Math.min(r.left, innerWidth - el.offsetWidth * s)) + 'px';
  el.style.top = Math.max(0, r.top) + 'px';
}
document.head.insertAdjacentHTML('beforeend', `<style>#p,#toast{transform-origin:0 0}#idle{background:var(--bg);color:inherit;font:inherit}
.grip{display:none;position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;z-index:5;
  background:linear-gradient(135deg,transparent 50%,var(--b) 50%);border-radius:0 0 18px 0}
.unlocked .grip{display:block}.unlocked #toast>.grip{opacity:1}</style>`);
for (const id of movable) {
  const grip = document.createElement('div');
  grip.className = 'grip'; grip.title = 'Drag to resize'; $(id).append(grip);
  grip.onpointerdown = e => {
    e.stopPropagation(); e.preventDefault();
    const left = $(id).getBoundingClientRect().left;
    const move = m => {
      const s = (m.clientX - left) / $(id).offsetWidth;
      resize(id, window.snappedSize ? snappedSize(id, s, m.altKey) : s);
    };
    const done = () => {
      removeEventListener('pointermove', move); drag = null;
      localStorage['size-' + id] = sizes[id] || 1;
      localStorage['pos-' + id] = JSON.stringify({ x: parseFloat($(id).style.left), y: parseFloat($(id).style.top) });
    };
    drag = { id, dx: 0, dy: 0, sizing: true };
    addEventListener('pointermove', move); addEventListener('pointerup', done, { once: true });
  };
  if (localStorage['size-' + id]) resize(id, +localStorage['size-' + id]);
}
$('lock').addEventListener('click', () => { if (unlocked) $('settings').hidden = true; });
document.head.insertAdjacentHTML('beforeend', '<style>#p.p{z-index:2}</style>');

// Loop button, pins, outline strength and minimise-after-choosing
$('rep').innerHTML = svg('M17 2l4 4-4 4M3 11v-1a4 4 0 014-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 01-4 4H3');
$('looks').insertAdjacentHTML('beforeend', `<label><span>Glow</span><input type="range" id="glow" min="0" max="100" aria-label="Glow strength"></label>
<label><input type="checkbox" id="leave"> Minimise after I choose a song and move away</label>`);
const setGlow = v => { document.documentElement.style.setProperty('--glow', v); localStorage.bloom = v; };
$('glow').value = localStorage.bloom ?? 70; setGlow($('glow').value);
$('glow').oninput = e => setGlow(e.target.value);
$('leave').checked = localStorage.leave !== 'off';
$('leave').onchange = e => localStorage.leave = e.target.checked ? 'on' : 'off';
let leaving;
function left() {
  if (leaving || !armed || !want || unlocked || !$('leave').checked || !$('settings').hidden) return;
  leaving = setTimeout(() => { leaving = null; if (armed && !over && want && !inField() && !inMenu()) { armed = false; show(false); } }, 600);
}
addEventListener('mousemove', e => { if (e.target.closest('#p,#menu')) { clearTimeout(leaving); leaving = null; } else left(); });
document.addEventListener('mouseleave', () => { over = false; left(); });
document.head.insertAdjacentHTML('beforeend', `<style>
#p .ring path,#toast .ring rect{stroke:color-mix(in srgb,var(--ra) calc(var(--glow) * 1%),#fff3ea);
  filter:drop-shadow(0 0 calc(var(--glow) * .09px) var(--ra))}
#p .ring path{opacity:calc(.1 + var(--glow) * .009);stroke-width:2px}
#toast .ring rect{opacity:calc(.2 + var(--glow) * .008)}
#rep{position:relative}#rep.one::after{content:'1';position:absolute;right:3px;bottom:1px;font-size:10px;font-weight:700}
#shuf.on,#rep.on{color:var(--b);background:color-mix(in srgb,var(--a) 28%,transparent)}
#pins{display:grid;grid-auto-flow:column;grid-auto-columns:105px;gap:6px;padding:0 10px 4px;overflow:auto hidden;scrollbar-width:thin}
#pins[hidden]{display:none}.c{position:relative}
.pin{position:absolute;top:11px;right:11px;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#000a;color:#fff;opacity:0}
.c:hover .pin{opacity:1}.c.kept .pin{opacity:1;background:var(--a)}
#settings{max-height:70vh;overflow:auto}#settings>*{min-width:0}</style>`);
$('pins').addEventListener('wheel', e => { e.preventDefault(); $('pins').scrollLeft += e.deltaY + e.deltaX; }, { passive: false });

// Neon glow. The panel must not clip it.
document.head.insertAdjacentHTML('beforeend', `<style>
#p.p,#toast{overflow:visible}.ring{overflow:visible}
#p .ring path,#toast .ring rect{stroke:color-mix(in srgb,var(--ra) calc(var(--glow) * .45%),#fff6f0);stroke-width:calc(1.5px + var(--glow) * .012px);filter:none}
#p .ring path{opacity:calc(.25 + var(--glow) * .01)}
#toast .ring rect{opacity:calc(.35 + var(--glow) * .01)}
#p .ring,#toast .ring{filter:drop-shadow(0 0 calc(var(--glow) * .03px) #fff8) drop-shadow(0 0 calc(var(--glow) * .1px) var(--ra)) drop-shadow(0 0 calc(var(--glow) * .24px) var(--ra))}
</style>`);
