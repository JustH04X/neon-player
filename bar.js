// A calmer main bar: the less-used buttons live behind "...", and the library folds away like a dropdown
const moreMenu = document.createElement('div');
moreMenu.className = 'more'; moreMenu.hidden = true; moreMenu.setAttribute('role', 'group'); moreMenu.setAttribute('aria-label', 'More controls');
for (const [id, label] of [['shuf', 'Shuffle'], ['rep', 'Loop'], ['radio', 'Song radio'], ['lyricsbtn', 'Lyrics'], ['fullbtn', 'Full screen']]) {
  const row = make('div', 'mi'), btn = $(id);
  row.append(btn, make('span', '', label));
  // the whole row works, not just the icon
  row.onclick = e => { if (!btn.contains(e.target)) btn.click(); if (id !== 'shuf' && id !== 'rep') shutMore(); };
  moreMenu.append(row);
}
$('fold').insertAdjacentHTML('beforebegin', `<button id="morebtn" aria-label="More" title="More" aria-expanded="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M5 10a2 2 0 110 4 2 2 0 010-4zm7 0a2 2 0 110 4 2 2 0 010-4zm7 0a2 2 0 110 4 2 2 0 010-4z"/></svg></button>`);
$('morebtn').closest('.bar').append(moreMenu);
function shutMore() { moreMenu.hidden = true; $('morebtn').setAttribute('aria-expanded', 'false'); }
$('morebtn').onclick = () => {
  if (!moreMenu.hidden) return shutMore();
  moreMenu.hidden = false; $('morebtn').setAttribute('aria-expanded', 'true');
  moreMenu.style.top = `${$('morebtn').offsetTop + $('morebtn').offsetHeight + 8}px`;
};
addEventListener('pointerdown', e => { if (!moreMenu.hidden && !e.target.closest('.more,#morebtn')) shutMore(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') shutMore(); }, true);
const showWithMore = show;
show = v => { shutMore(); showWithMore(v); };

// The library: pins, playlists and results, folded away with one click
$('pinhead').insertAdjacentHTML('beforebegin', '<button id="libtoggle" type="button"><span>Library</span><i aria-hidden="true">▾</i></button>');
const setLibrary = open => {
  const was = $('body').classList.contains('shut');
  $('body').classList.toggle('shut', !open); $('libtoggle').setAttribute('aria-expanded', open);
  if (open && was && !document.body.classList.contains('game')) for (const id of ['pins', 'grid']) $(id).animate([{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }], { duration: 250, easing: 'ease-out' });
};
const libraryKept = () => localStorage.library !== 'shut';
// opened for a moment when you ask for something that shows up there; your choice stays saved
function showLibrary() { $('body').classList.remove('searching'); setLibrary(true); }
// Search results show under the box while the library itself stays folded
const searching = () => {
  const on = !!$('q').value.trim();
  $('body').classList.toggle('searching', on);
  if (on) setLibrary(libraryKept());
};
$('libtoggle').onclick = () => {
  const open = $('body').classList.contains('shut');
  localStorage.library = open ? 'open' : 'shut'; setLibrary(open);
  if (open && !$('grid').children.length) recent();
};
// the tabs open the library for a moment; the search box, its history and Apple / YT Music don't
document.querySelector('.find').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.closest('#past') || b.classList.contains('src')) setTimeout(searching); else showLibrary();
}, true);
$('q').addEventListener('input', searching);
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') searching(); });
// next time the player is opened, it's back how you left it
new MutationObserver(() => { if ($('p').classList.contains('min') || $('p').classList.contains('off')) { shutMore(); setLibrary(libraryKept()); searching(); } })
  .observe($('p'), { attributes: true, attributeFilter: ['class'] });
setLibrary(libraryKept());

document.head.insertAdjacentHTML('beforeend', `<style>
#p .bar{position:relative}
.more{position:absolute;right:12px;z-index:30;display:grid;gap:2px;min-width:170px;padding:6px;border-radius:16px;background:color-mix(in srgb,var(--bg) 94%,#000);border:1px solid color-mix(in srgb,var(--a) 45%,transparent);box-shadow:0 12px 30px #000a}
.more[hidden]{display:none}
.more .mi{display:flex;align-items:center;gap:10px;padding:2px 10px 2px 2px;border-radius:10px;font-size:13px;cursor:pointer;white-space:nowrap}
.more .mi:hover{background:#ffffff17}.more .mi:has(button.on){color:var(--b)}
#libtoggle{display:flex;justify-content:space-between;align-items:center;width:100%;padding:7px 16px;font-size:12px;font-weight:700;opacity:.75;border-top:1px solid #ffffff1f;border-radius:0}
#libtoggle:hover{opacity:1}#libtoggle i{font-style:normal;transition:rotate .25s}#body.shut #libtoggle i{rotate:-90deg}
#body.shut:not(.searching) :is(#pinhead,#pins,#head,#grid){display:none!important}
#body.shut.searching :is(#pinhead,#pins,#libtoggle){display:none!important}</style>`);
