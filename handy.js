// Scroll for volume, drag to reorder Up next, and no accidental text highlighting
document.head.insertAdjacentHTML('beforeend', `<style>
body{user-select:none}input,textarea{user-select:text}img{-webkit-user-drag:none}
#volpop{position:absolute;z-index:6;left:50%;top:18px;translate:-50% 0;padding:5px 14px;border-radius:20px;background:var(--b);color:var(--bg);font-weight:800;font-size:13px;pointer-events:none}
#grid.sortable .c{cursor:grab;touch-action:none}#grid.sortable .c.lifted{opacity:.35}
#grid.sortable .c.over{outline:2px dashed var(--b);outline-offset:-2px;border-radius:16px}</style>`);

// ---- scroll over the speaker or the volume slider ----
let volTimer;
$('p').addEventListener('wheel', e => {
  // a few pixels of leeway, as the slider is thin
  const from = $('vol').previousElementSibling.getBoundingClientRect(), to = $('vol').getBoundingClientRect();
  const onVolume = e.clientX >= from.left - 8 && e.clientX <= to.right + 8 && e.clientY >= to.top - 10 && e.clientY <= to.bottom + 10;
  if (!e.deltaY || !onVolume) return;
  e.preventDefault();
  const vol = $('vol');
  vol.value = Math.max(0, Math.min(100, +vol.value + (e.deltaY < 0 ? 5 : -5)));
  vol.dispatchEvent(new Event('input', { bubbles: true }));
  let pop = $('volpop');
  if (!pop) { pop = make('div'); pop.id = 'volpop'; $('p').append(pop); }
  pop.textContent = `Volume ${vol.value}%`;
  clearTimeout(volTimer); volTimer = setTimeout(() => pop.remove(), 900);
}, { passive: false });

// ---- drag to reorder Up next ----
let queueShown = [];
const tiles = () => [...$('grid').querySelectorAll('.c')];
const showQueue = upNext;
upNext = async function () {
  await showQueue();
  if (!['Up next', 'Up next · drag to reorder'].includes($('head').textContent)) return;
  queueShown = onYT() ? list.slice(at + 1, at + 31) : ((await desk.music('queue'))?.items || []);
  if (queueShown.length < 2) return;
  $('head').textContent = 'Up next · drag to reorder';
  $('grid').classList.add('sortable');
};
$('next-up').onclick = () => upNext();
// any other page replaces the tiles, and with them the sorting
new MutationObserver(() => { if (!$('head').textContent.startsWith('Up next')) $('grid').classList.remove('sortable'); })
  .observe($('head'), { childList: true, characterData: true, subtree: true });
async function moveSong(from, to) {
  const song = queueShown[from];
  if (!song || from === to) return;
  if (onYT()) {
    const rest = [...list], now = at + 1 + from;
    if (rest[now] !== song) return upNext();
    rest.splice(now, 1); rest.splice(at + 1 + to, 0, song); list = rest;
  } else {
    $('head').textContent = 'Up next · moving…';
    const r = await desk.music('reorder', { id: song.id, from, to });
    if (r?.error) say(r.error);
  }
  await upNext();
}
let lift = null;
$('grid').addEventListener('pointerdown', e => {
  const tile = e.target.closest('.c');
  if (e.button || !tile || !$('grid').classList.contains('sortable') || e.target.closest('.soon,.add,.pin')) return;
  lift = { tile, from: tiles().indexOf(tile), x: e.clientX, y: e.clientY, moving: false, over: null };
});
addEventListener('pointermove', e => {
  if (!lift) return;
  if (!lift.moving && Math.hypot(e.clientX - lift.x, e.clientY - lift.y) < 6) return;
  lift.moving = true; lift.tile.classList.add('lifted');
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('#grid .c') || null;
  lift.over?.classList.remove('over');
  lift.over = under === lift.tile ? null : under;
  lift.over?.classList.add('over');
  // near an edge, scroll so songs further down can be reached
  const box = $('grid').getBoundingClientRect();
  if (e.clientY > box.bottom - 30) $('grid').scrollTop += 12; else if (e.clientY < box.top + 30) $('grid').scrollTop -= 12;
});
let justDragged = 0;
const letGo = drop => {
  if (!lift) return;
  const { tile, from, over, moving } = lift;
  lift = null; tile.classList.remove('lifted'); over?.classList.remove('over');
  if (!moving) return;
  justDragged = Date.now();
  if (drop && over) moveSong(from, tiles().indexOf(over));
};
addEventListener('pointerup', () => letGo(true));
addEventListener('pointercancel', () => letGo(false));
// letting go after a drag shouldn't also play the song
$('grid').addEventListener('click', e => { if (Date.now() - justDragged < 250) { e.stopPropagation(); e.preventDefault(); } }, true);
