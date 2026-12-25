// Move and resize mode: a bar with a big Done button, a grid to snap to, and Esc or double-click to finish.
(() => {
  const GRID = 20, NEAR = 14;
  document.body.insertAdjacentHTML('beforeend', `<div id="gridfx" hidden aria-hidden="true"></div>
<div id="editbar" role="toolbar" aria-label="Move and resize" hidden><span><b>Move and resize</b><small>Drag to move, pull the corner to resize. Esc when done.</small></span>
<label><input type="checkbox" id="snap"> Snap to grid</label><button type="button" class="btn" id="editreset">Reset</button><button type="button" class="btn" id="editdone">Done</button></div>`);
  const snap = $('snap');
  snap.checked = localStorage.snap !== 'off';
  const show = () => {
    $('editbar').hidden = !unlocked;
    $('gridfx').hidden = !unlocked || !snap.checked;
  };
  snap.onchange = () => { localStorage.snap = snap.checked ? 'on' : 'off'; show(); };
  const done = () => { if (unlocked) $('lock').click(); };
  $('lock').addEventListener('click', () => { show(); $('lock').textContent = unlocked ? 'Done moving' : 'Move and resize'; });
  $('lock').textContent = 'Move and resize';
  $('editdone').onclick = done;
  addEventListener('keydown', e => { if (unlocked && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); done(); } }, true);
  for (const id of movable) $(id).addEventListener('dblclick', e => { if (!e.target.closest('button:not(#toast),input,select')) done(); });
  $('editreset').onclick = () => {
    for (const id of movable) {
      localStorage.removeItem('pos-' + id); localStorage.removeItem('size-' + id); delete sizes[id];
      $(id).style.left = $(id).style.top = $(id).style.scale = '';
    }
    $('grid').style.maxHeight = '';
  };
  // Where a dragged box should land: on the grid, or flush with a screen edge or the middle when close to it. Alt skips it.
  window.snapped = (id, x, y, free) => {
    if (!snap.checked || free) return [x, y];
    const box = $(id).getBoundingClientRect();
    const line = (v, size, room) => {
      for (const stop of [0, (room - size) / 2, room - size]) if (Math.abs(v - stop) < NEAR) return stop;
      return Math.round(v / GRID) * GRID;
    };
    return [line(x, box.width, innerWidth), line(y, box.height, innerHeight)];
  };
  // resizing goes in grid steps of width
  window.snappedSize = (id, s, free) => !snap.checked || free ? s : Math.round(s * $(id).offsetWidth / GRID) * GRID / $(id).offsetWidth;
  document.head.insertAdjacentHTML('beforeend', `<style>
#gridfx{position:fixed;inset:0;z-index:0;pointer-events:none;background-color:#0003;
  background-image:linear-gradient(to right,#5cf2ff26 1px,transparent 1px),linear-gradient(to bottom,#5cf2ff26 1px,transparent 1px);background-size:${GRID}px ${GRID}px}
#editbar{position:fixed;left:50%;bottom:40px;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:16px;padding:12px 16px;border-radius:18px;
  background:#16101ff2;border:1px solid #5cf2ff;box-shadow:0 0 22px #5cf2ff66;color:#fff;white-space:nowrap}
#editbar span{display:flex;flex-direction:column}#editbar small{opacity:.7;font-size:12px}
#editbar label{display:flex;align-items:center;gap:6px;cursor:pointer}
#editbar #editdone{background:#5cf2ff;color:#10061a;font-weight:700;padding:8px 22px}
#editbar[hidden],#gridfx[hidden]{display:none}</style>`);
})();
