// The welcome tour: a few cards with pictures. Shown once, and again from Settings.
const keyName = () => (binds.show || '').replace('Control', 'Ctrl').replaceAll('+', ' + ');
const TOUR = [
  ['Welcome to Neon Player', () => `A music player that sits over your game. ${binds.show ? `Press <b>${keyName()}</b> to show or hide it.` : 'Set a shortcut in Settings to show or hide it.'}`],
  ['Sign in to Apple Music', () => 'Use your own account. Press the button, sign in on Apple’s page, and it closes by itself. No Apple Music? Skip this and use <b>YT Music</b> from the search screen.'],
  ['The bar', () => 'Play, skip and heart songs. <b>…</b> holds shuffle, loop, song radio, lyrics and full screen. The minus hides the player. <b>Hold</b> the power button to quit.'],
  ['Find your music', () => 'Press the <b>magnifier</b> to search, or paste a Spotify or YouTube link. Songs you heart are kept on Home and in Songs.'],
  ['DJ, Stats and Journal', () => 'Under the <b>chart button</b>: moods that pick songs for you, what you play most, and a calendar of your listening.'],
  ['Make it yours', () => 'Press the <b>sliders</b> for themes, shortcuts and more. You can replay this tour from there.']
];
let tourStep = 0;
function closeTour() { $('tour')?.remove(); localStorage.toured = '1'; }
function drawTour() {
  const [title, words] = TOUR[tourStep], card = $('tour').firstChild, last = tourStep === TOUR.length - 1;
  card.textContent = '';
  const shot = make('img'); shot.src = `tour${tourStep + 1}.png`; shot.alt = ''; shot.onerror = () => shot.remove();
  const text = make('p'); text.innerHTML = words();
  const dots = make('div', 'dots'); TOUR.forEach((_, i) => dots.append(make('i', i === tourStep ? 'on' : '')));
  const foot = make('div', 'foot'), go = (label, cls, fn) => { const b = make('button', cls, label); b.type = 'button'; b.onclick = fn; foot.append(b); return b; };
  go(last ? '' : 'Skip', 'skip', closeTour).hidden = last;
  foot.append(dots);
  if (tourStep) go('Back', '', () => { tourStep--; drawTour(); });
  const next = go(last ? 'Start listening' : 'Next', 'fwd', () => { if (last) return closeTour(); tourStep++; drawTour(); });
  card.append(shot, make('h2', '', title), text);
  if (tourStep === 1) {
    const sign = make('button', 'sign', 'Sign in to Apple Music'); sign.type = 'button'; sign.onclick = () => desk.signin();
    card.append(sign);
  }
  card.append(foot); next.focus({ preventScroll: true });
}
function openTour() {
  closeTour(); tourStep = 0; $('settings').hidden = true; stopRecording();
  const el = make('div'), card = make('div', 'tcard'); el.id = 'tour';
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Welcome tour');
  el.append(card); document.body.append(el); drawTour();
}
addEventListener('keydown', e => { if (e.key === 'Escape' && $('tour')) { e.stopPropagation(); closeTour(); } }, true);
desk.onAction(a => {
  if (a !== 'signedin') return;
  say('Signed in to Apple Music');
  loading = null; loadLibrary();
  if ($('tour') && tourStep === 1) { tourStep = 2; drawTour(); }
});
const tourButton = make('button', 'btn', 'Welcome tour'); tourButton.type = 'button'; tourButton.id = 'tourbtn'; tourButton.onclick = openTour;
$('moverbtn').after(tourButton);
document.head.insertAdjacentHTML('beforeend', `<style>
#tour{position:fixed;inset:0;z-index:200;display:grid;place-items:center;pointer-events:none}
.tcard{pointer-events:auto;width:min(520px,94vw);max-height:94vh;overflow:auto;display:flex;flex-direction:column;gap:12px;padding:18px;border-radius:24px;background:color-mix(in srgb,var(--bg) 96%,#000);border:2px solid color-mix(in srgb,var(--a) 70%,transparent);box-shadow:0 0 40px color-mix(in srgb,var(--a) 40%,transparent),0 20px 60px #000c;text-align:center}
.tcard img{width:100%;height:270px;object-fit:contain;border-radius:14px;background:#0004}
.tcard h2{margin:0;font-size:20px}.tcard p{margin:0;font-size:14px;line-height:1.5;opacity:.9;min-height:63px}.tcard b{color:var(--b)}
.tcard button{border-radius:20px;padding:8px 16px;font-weight:700}
.tcard .sign,.tcard .fwd{background:var(--b);color:var(--bg)}.tcard .sign{align-self:center}
.tcard .foot{display:flex;align-items:center;gap:8px}.tcard .dots{flex:1;display:flex;justify-content:center;gap:6px}
.tcard .dots i{width:7px;height:7px;border-radius:50%;background:#ffffff40}.tcard .dots i.on{background:var(--b)}
.tcard .skip{opacity:.7;padding-inline:6px}.tcard .skip[hidden]{display:block;visibility:hidden}</style>`);
if (!localStorage.toured) openTour();
