// Compact player: everything on one slim bar, with the library and settings dropping from it.
// The same buttons as the classic look, rearranged, so they all work as before.
(() => {
  const p = $('p'), bar = p.querySelector('.bar');
  $('vol').previousElementSibling.classList.add('spk');
  // these live in the “...” menu normally, and come out onto the bar
  const borrowed = ['shuf', 'rep', 'fullbtn'].map(id => ({ btn: $(id), row: $(id).parentElement }));
  // and these go the other way, to keep the bar short
  const tucked = [['hubbtn', 'DJ, stats and journal'], ['quit', 'Quit (hold)']].map(([id, label]) => {
    const row = make('div', 'mi'); row.hidden = true; row.append(make('span', '', label));
    return { btn: $(id), row, home: $(id).nextElementSibling };
  });
  const select = make('label');
  select.innerHTML = '<span>Player shape</span><select id="shape" class="btn"><option value="classic">Classic</option><option value="compact">Compact bar</option></select>';
  $('settings').querySelector('.pane').append(select);

  const compact = () => p.classList.contains('compact');
  // near the bottom of the screen, things open upwards instead.
  // Only touch the player when something really changes: it's being watched, and would loop otherwise.
  let lifted = '';
  function lean() {
    const up = compact() && (parseFloat(p.style.top) || 0) > innerHeight / 2;
    if (p.classList.contains('up') !== up) p.classList.toggle('up', up);
    // 70 is the height of the folded bar; anything taller rises above it
    const over = up ? Math.max(0, p.offsetHeight - 70) : 0;
    const want = over ? `0px ${-over * (+p.style.scale || 1)}px` : '';
    if (want !== lifted) p.style.translate = lifted = want;
  }
  function shape(on, keepCentre) {
    const before = p.getBoundingClientRect();
    p.classList.toggle('compact', on);
    for (const { btn, row } of borrowed) {
      row.hidden = on;
      if (on) bar.append(btn); else row.prepend(btn);
    }
    for (const { btn, row, home } of tucked) {
      row.hidden = !on;
      if (on) { row.prepend(btn); moreMenu.append(row); }
      else { if (home) home.before(btn); else bar.append(btn); row.remove(); }
    }
    // grow and shrink about the middle, and never off the edge of the screen
    if (p.style.left && before.width) {
      const s = +p.style.scale || 1;
      let x = parseFloat(p.style.left);
      if (keepCentre) x += (before.width - p.offsetWidth * s) / 2;
      place('p', x, parseFloat(p.style.top) || 0);
      if (keepCentre) localStorage['pos-p'] = JSON.stringify({ x: parseFloat(p.style.left), y: parseFloat(p.style.top) });
    }
    lean();
  }
  $('shape').value = localStorage.shape === 'compact' ? 'compact' : 'classic';
  $('shape').onchange = () => { localStorage.shape = $('shape').value; shape($('shape').value === 'compact', true); };
  if (localStorage.shape === 'compact') {
    shape(true);
    try { const at = JSON.parse(localStorage['pos-p']); place('p', at.x, at.y); } catch (e) {}
  }
  // a tucked-in row works wherever you click it
  for (const { btn, row } of tucked) row.addEventListener('click', e => { if (btn.id === 'hubbtn' && !btn.contains(e.target)) { shutMore(); btn.click(); } else if (btn.id === 'hubbtn') shutMore(); });
  new ResizeObserver(lean).observe(p);
  new MutationObserver(lean).observe(p, { attributes: true, attributeFilter: ['style', 'class'] });
  // moving it is done folded, so it goes where you put it
  $('lock').addEventListener('click', () => { if (unlocked && compact()) { $('settings').hidden = true; mini(true); } });

  document.head.insertAdjacentHTML('beforeend', `<style>
#p.p.compact{width:min(1000px,100vw);max-width:none;display:flex;flex-wrap:wrap;align-items:center;column-gap:2px;border-radius:24px}
#p.p.compact.min{border-radius:34px}
#p.p.compact.up{flex-wrap:wrap-reverse}
#p.compact:not([style*=left]){left:max(0px,calc(50% - 500px))}
#p.compact>.bar,#p.compact>.seek{display:contents}
#p.compact>:is(#settings,#body){order:100;flex:0 0 100%;min-width:0}
#p.compact #settings{max-width:640px;margin:0 auto}
#p.compact .bar>*,#p.compact .seek>*{margin-block:12px;transition:opacity .3s .5s}
#p.compact.off .bar>:not(.more),#p.compact.off .seek>*{opacity:0;transition:opacity .22s}
#p.compact .art{order:1;margin-left:12px}
#p.compact #roomchip{order:2}
#p.compact .bar .t{order:2;flex:0 1 150px;margin:12px 8px}
#p.compact #shuf{order:3}#p.compact #prev{order:4}#p.compact #play{order:5}#p.compact #next{order:6}#p.compact #rep{order:7}
#p.compact #now{order:8;margin-left:12px;font-size:12px}
#p.compact #pos{order:9;flex:1;margin-inline:8px}
#p.compact #dur{order:10;font-size:12px;margin-right:10px}
#p.compact #like{order:11}
#p.compact .spk{order:12;display:flex;margin-left:4px}
#p.compact #vol{order:13;flex:0 0 62px;margin-inline:4px 6px}
#p.compact #fold{order:14}#p.compact #gear{order:15}#p.compact #morebtn{order:16}#p.compact #fullbtn{order:17}
#p.compact #hide{order:18;margin-right:12px}
#p.compact .bar>button{flex:none}
#p.compact.up .more{top:auto!important;bottom:62px}
#p.compact>#viz{left:34px;right:34px}
#p.compact>#say{top:76px}
#p.compact.up>#say{top:auto;bottom:76px}
.more .mi[hidden]{display:none}
.more .mi>span:first-child:last-child{padding-left:10px}
body.unlocked #p.compact .bar>button{pointer-events:auto}</style>`);
  lean();
})();
