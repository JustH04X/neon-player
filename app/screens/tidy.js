// Settings, tidied: beat effects and the panda get their own tab, themes are a row of dots.
// Runs last, so every script has added its controls first. They're moved, not remade, so they work as before.
(() => {
  // collect each control before moving any: one that's off the page can't be found by id
  const ids = ['shape', 'vis', 'bars', 'hears', 'sat', 'solid', 'glow', 'vinyl', 'wave', 'wavesize', 'thumpy', 'fx', 'pet', 'petwear'];
  const found = Object.fromEntries(ids.map(i => [i, $(i)])), trydrop = $('trydrop'), note = $('wavehears'), themes = $('themes');
  const s = $('settings'), tabs = s.querySelector('.stabs'), look = s.querySelector('.pane');
  const row = id => found[id].closest('label');
  const card = (title, ...items) => { const box = make('section', 'card'); if (title) box.append(make('h3', '', title)); box.append(...items); return box; };
  const sub = (...items) => { const box = make('div', 'sub'); box.append(...items); return box; };
  for (const id of ['vis', 'wave', 'fx', 'pet']) row(id).classList.add('main');
  row('hears').querySelector('span').textContent = 'Sound source';

  const themeCard = card('Theme', themes), named = make('em');
  themeCard.querySelector('h3').append(named);
  for (const b of themes.children) { b.title = b.textContent.trim(); b.setAttribute('aria-label', b.title); }
  const nameIt = () => named.textContent = themes.querySelector('.sel')?.title || '';
  new MutationObserver(nameIt).observe(themes, { subtree: true, attributes: true, attributeFilter: ['class'] });
  nameIt();

  // the panda on a little stage: a live copy of the one by the player, with his outfits as buttons
  const stage = make('div', 'stage'), twin = $('panda').cloneNode(true);
  twin.id = 'pandatwin'; twin.hidden = false; twin.removeAttribute('style'); stage.append(twin);
  const chips = make('div', 'chips'), wear = found.petwear;
  chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Panda outfit');
  const mark = () => { for (const b of chips.children) b.setAttribute('aria-pressed', b.dataset.v === wear.value); };
  for (const o of wear.options) {
    const b = make('button', '', o.textContent); b.type = 'button'; b.dataset.v = o.value;
    b.onclick = () => { wear.value = o.value; wear.onchange(); mark(); };
    chips.append(b);
  }
  mark();
  const gone = row('petwear'); gone.hidden = true; gone.classList.add('tucked');
  const effects = make('div', 'pane'), tab = make('button', '', 'Effects');
  effects.append(
    card('', row('pet'), stage, chips, gone),
    card('', row('wave'), sub(row('wavesize'), row('thumpy'), trydrop)),
    card('', row('vis'), sub(row('bars'))),
    card('', row('fx')),
    card('Listens to', row('hears'), note));

  // the old cards on Look are now empty or gone
  look.textContent = '';
  look.append(themeCard, card('', row('shape'), row('sat'), row('solid'), row('glow'), row('vinyl')));
  look.after(effects);
  tab.type = 'button'; tab.setAttribute('role', 'tab');
  tabs.children[0].after(tab);
  const panes = () => [...s.querySelectorAll('.pane')];
  const open = i => {
    panes().forEach((p, j) => p.hidden = i !== j);
    [...tabs.children].forEach((t, j) => t.setAttribute('aria-selected', i === j));
    localStorage.settingsTab = tabs.children[i].textContent; s.scrollTop = 0;
  };
  const was = localStorage.settingsTab;
  [...tabs.children].forEach((t, i) => t.onclick = () => open(i));
  open(Math.max(0, [...tabs.children].findIndex(t => t.textContent === was)));

  // keep the twin moving in step while it's on screen
  setInterval(() => {
    const real = $('panda');
    if (!stage.offsetParent || real.hidden) return;
    twin.setAttribute('class', real.getAttribute('class'));
    const a = real.querySelectorAll('svg *'), b = twin.querySelectorAll('svg *');
    a.forEach((el, i) => {
      for (const name of ['transform', 'style']) if (el.hasAttribute(name)) b[i].setAttribute(name, el.getAttribute(name));
    });
  }, 33);

  document.head.insertAdjacentHTML('beforeend', `<style>
#settings .card{padding:12px 14px;gap:4px}
#settings .card h3{text-transform:none;letter-spacing:0;font-size:13px;color:inherit;display:flex;justify-content:space-between}
#settings .card h3 em{font-style:normal;font-weight:500;color:var(--b)}
#settings .card label.main{font-weight:700;font-size:14px}
#settings .card label.tucked{display:none}
#settings .sub{display:grid;gap:4px;margin:4px 0 0 2px;padding-left:12px;border-left:2px solid color-mix(in srgb,var(--a) 60%,transparent)}
#settings .card:has(label.main input:not(:checked)) .sub{display:none}
#settings .card #themes{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px}
#settings #themes .sw{width:40px;height:40px;padding:0;border-radius:50%;font-size:0;justify-content:center;gap:0;border:2px solid transparent;outline:none}
#settings #themes .sw i{width:30px;height:30px;margin:0;flex:none}
#settings #themes .sw.sel{border-color:var(--b);box-shadow:0 0 10px var(--b)}
#settings #themes .sw:focus-visible{outline:2px solid var(--b)}
.stage{display:flex;justify-content:center;align-items:flex-end;height:112px;margin:2px 0;border-radius:14px;background:radial-gradient(80% 90% at 50% 100%,color-mix(in srgb,var(--a) 45%,transparent),transparent 75%),#0004;border-bottom:2px solid var(--a)}
#settings #pandatwin{position:static;width:86px}
.chips{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:4px}
.chips button{padding:6px 4px;border-radius:10px;font-size:12px;background:#ffffff12;border:1px solid #ffffff1a}
.chips button:first-child{grid-column:1/-1}
.chips button[aria-pressed=true]{background:var(--a);border-color:var(--a);color:#fff;font-weight:700}
#settings #wavehears{font-size:12px;opacity:.7}
</style>`);
})();
