// A little panda who sits by the player and dances: bops on each drum hit, goes wild on a drop, naps when the music stops.
(() => {
  const card = $('wave').closest('label').parentElement;
  card.insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="pet"> Dancing panda</label>');
  const on = $('pet');
  on.checked = localStorage.pet !== 'off';

  const INK = '#17121c', FUR = '#fbf8f4';
  const art = `<svg viewBox="0 0 120 134" aria-hidden="true">
<g class="all">
  <ellipse cx="38" cy="116" rx="17" ry="12" fill="${INK}" class="footl"/><ellipse cx="82" cy="116" rx="17" ry="12" fill="${INK}" class="footr"/>
  <ellipse cx="38" cy="118" rx="7" ry="5" fill="#f49ac1"/><ellipse cx="82" cy="118" rx="7" ry="5" fill="#f49ac1"/>
  <ellipse cx="60" cy="94" rx="31" ry="27" fill="${FUR}"/><path d="M31 87Q60 70 89 87L86 79Q60 64 34 79Z" fill="${INK}"/>
  <g class="arml"><path d="M36 80Q16 84 17 103Q20 112 29 107Q33 94 43 90Z" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></g>
  <g class="armr"><path d="M84 80Q104 84 103 103Q100 112 91 107Q87 94 77 90Z" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></g>
  <g class="head">
    <path d="M20 46Q18 6 60 8Q102 6 100 46" fill="none" style="stroke:var(--a)" stroke-width="6" stroke-linecap="round"/>
    <circle cx="27" cy="19" r="15" fill="${INK}" stroke="#ffffff59" stroke-width="1.5"/><circle cx="93" cy="19" r="15" fill="${INK}" stroke="#ffffff59" stroke-width="1.5"/>
    <circle cx="27" cy="19" r="6" fill="#f49ac1" opacity=".55"/><circle cx="93" cy="19" r="6" fill="#f49ac1" opacity=".55"/>
    <ellipse cx="60" cy="49" rx="40" ry="35" fill="${FUR}"/>
    <ellipse cx="43" cy="50" rx="11" ry="14" fill="${INK}" transform="rotate(35 43 50)"/><ellipse cx="77" cy="50" rx="11" ry="14" fill="${INK}" transform="rotate(-35 77 50)"/>
    <g class="open"><circle cx="45" cy="49" r="5.5" fill="#fff"/><circle cx="75" cy="49" r="5.5" fill="#fff"/><circle cx="46" cy="50" r="3.6" fill="${INK}"/><circle cx="74" cy="50" r="3.6" fill="${INK}"/><circle cx="47.6" cy="48" r="1.4" fill="#fff"/><circle cx="75.6" cy="48" r="1.4" fill="#fff"/></g>
    <g class="happy" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M39 52q6-8 12 0"/><path d="M69 52q6-8 12 0"/></g>
    <g class="shut" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M39 49q6 5 12 0"/><path d="M69 49q6 5 12 0"/></g>
    <circle cx="33" cy="65" r="6" fill="#ff8fc0" opacity=".65"/><circle cx="87" cy="65" r="6" fill="#ff8fc0" opacity=".65"/>
    <ellipse cx="60" cy="62" rx="6" ry="4.2" fill="${INK}"/>
    <path class="smile" d="M51 69q4.5 6 9 0q4.5 6 9 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <path class="yay" d="M52 68h16q-1 12-8 12t-8-12Z" fill="#7a2442" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <rect x="11" y="40" width="15" height="24" rx="7" style="fill:var(--b)"/><rect x="94" y="40" width="15" height="24" rx="7" style="fill:var(--b)"/>
  </g>
</g>
<g class="zzz" fill="#fff" font-weight="800" font-family="sans-serif"><text x="96" y="22" font-size="13">z</text><text x="106" y="11" font-size="17">z</text></g>
</svg>`;
  const make_ = id => {
    const el = make('div', 'panda'); el.id = id; el.innerHTML = art; el.hidden = true;
    const part_ = name => el.querySelector('.' + name);
    return { el, all: part_('all'), head: part_('head'), arml: part_('arml'), armr: part_('armr'), zzz: part_('zzz') };
  };
  const small = make_('panda'), big = make_('fpanda');
  document.body.append(small.el);
  full.append(big.el);

  let timer = null, last = 0, kick = 0, hitAt = 0, dropAt = 0, party = 0, t = 0, side = 1, quiet = 0;
  function pose(p, playing) {
    const asleep = !playing && quiet > 1500;
    p.el.classList.toggle('asleep', asleep);
    p.el.classList.toggle('party', party > 0);
    p.el.classList.toggle('grin', party > 0 || kick > .6);
    const sway = Math.sin(t * 3), jump = party > 0 ? Math.abs(Math.sin(party * 9)) * 22 : kick * 9;
    const squash = party > 0 ? 0 : kick * .07;
    const lean = asleep ? 0 : playing ? sway * 3 : 0;
    p.all.setAttribute('transform', `translate(0 ${-jump}) rotate(${lean} 60 120) translate(60 126) scale(${1 + squash} ${1 - squash}) translate(-60 -126)`);
    // the head nods from side to side, one way for each hit
    const nod = asleep ? 14 + Math.sin(t * 1.4) * 2 : playing ? side * kick * 13 + sway * 4 : 0;
    p.head.setAttribute('transform', `translate(0 ${asleep ? 6 : kick * 3}) rotate(${nod} 60 78)`);
    const wave = party > 0 ? 125 + Math.sin(party * 18) * 25 : playing ? kick * 75 + Math.max(0, sway) * 14 : 0;
    const wave2 = party > 0 ? 125 - Math.sin(party * 18) * 25 : playing ? kick * 75 + Math.max(0, -sway) * 14 : 0;
    p.arml.setAttribute('transform', `rotate(${wave} 38 84)`);
    p.armr.setAttribute('transform', `rotate(${-wave2} 82 84)`);
    p.zzz.style.opacity = asleep ? .5 + Math.sin(t * 2.4) * .4 : 0;
  }
  // where the small one sits: on top of the player if there's room, otherwise beside it
  function place_() {
    const host = !$('p').classList.contains('off') ? $('p') : $('toast').classList.contains('show') ? $('toast') : null;
    if (!host || fs) return false;
    const r = host.getBoundingClientRect(), w = host === $('p') ? 84 : 62, h = w * 134 / 120;
    let x, y;
    if (r.top >= h * .8) { x = r.right - w - 30; y = r.top - h * .9; }
    else {
      x = r.right + 8 + w <= innerWidth ? r.right + 8 : r.left - w - 8;
      y = r.top + Math.max(0, Math.min(r.height - h, 6));
    }
    Object.assign(small.el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px` });
    return true;
  }
  function draw() {
    const now = performance.now(), passed = Math.min(60, now - (last || now));
    last = now;
    const playing = $('art').classList.contains('playing'), hit = window.waveHit;
    quiet = playing ? 0 : quiet + passed;
    kick = Math.max(0, kick * .82 ** (passed / 30));
    if (playing && ear && hit && hit.at > hitAt) { hitAt = hit.at; kick = hit.power; side = -side; }
    if (window.waveDrop > dropAt) { if (now - window.waveDrop < 250) party = 2.6; dropAt = window.waveDrop; }
    party = Math.max(0, party - passed / 1000);
    t += passed / 1000 * (playing ? 1 + kick * 2 : .7);
    small.el.hidden = !place_();
    big.el.hidden = !fs;
    if (!small.el.hidden) pose(small, playing);
    if (fs) pose(big, playing);
  }
  function apply() {
    const active = on.checked && !gaming;
    document.body.classList.toggle('petting', active);
    if (active && !timer) {
      let drawn = 0;
      const frame = now => { timer = requestAnimationFrame(frame); if (now - drawn > 30) { drawn = now; draw(); } };
      timer = requestAnimationFrame(frame);
    }
    if (!active && timer) { cancelAnimationFrame(timer); timer = null; small.el.hidden = big.el.hidden = true; }
  }
  on.onchange = () => { localStorage.pet = on.checked ? 'on' : 'off'; apply(); };
  setInterval(apply, 1000);
  apply();
  // it never gets in the way of a click
  document.head.insertAdjacentHTML('beforeend', `<style>.panda{position:fixed;z-index:3;pointer-events:none;filter:drop-shadow(0 4px 8px #0008)}.panda[hidden]{display:none}
.panda svg{display:block;width:100%;height:auto;overflow:visible}
.panda .happy,.panda .shut,.panda .yay{display:none}
.panda.grin .open,.panda.grin .smile{display:none}.panda.grin .happy,.panda.grin .yay{display:inline}
.panda.asleep .open{display:none}.panda.asleep .shut{display:inline}
#fpanda{position:absolute;left:3vw;bottom:2vh;width:19vh;z-index:6}</style>`);
})();
