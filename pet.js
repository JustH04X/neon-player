// A little panda who sits by the player and dances: bops on each drum hit, goes wild on a drop, naps when the music stops.
(() => {
  const card = $('wave').closest('label').parentElement;
  card.insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="pet"> Dancing panda</label>');
  const on = $('pet');
  on.checked = localStorage.pet !== 'off';

  const INK = '#17121c', FUR = '#fbf8f4';
  const STYLES = { plain: 'Just headphones', disco: '80s disco', rock: 'Rock', hiphop: 'Hip-hop', latin: 'Latin', dance: 'Club', chill: 'Chill', xmas: 'Santa hat' };
  card.insertAdjacentHTML('beforeend', `<label><span>Panda outfit</span><select id="petwear" class="btn"><option value="auto">Matches the song</option>${
    Object.entries(STYLES).map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}</select></label>`);
  const wear = $('petwear');
  wear.value = localStorage.petwear || 'auto';
  wear.onchange = () => localStorage.petwear = wear.value;
  const styleFor = (info, title) => {
    const genre = (info?.genre || '').toLowerCase();
    if (/holiday|christmas/.test(genre) || /christmas|xmas|santa|jingle|mistletoe|sleigh/i.test(title)) return 'xmas';
    if (/disco/.test(genre) || (info?.year >= 1980 && info.year <= 1989)) return 'disco';
    if (/latin|urbano|reggaeton|salsa|mexican/.test(genre)) return 'latin';
    if (/hip.?hop|rap/.test(genre)) return 'hiphop';
    if (/rock|metal|punk|alternative/.test(genre)) return 'rock';
    if (/dance|electronic|house|techno/.test(genre)) return 'dance';
    if (/classical|jazz|acoustic|soul|r&b|singer|folk|ambient|easy/.test(genre)) return 'chill';
    return 'plain';
  };
  let song = '', fits = 'plain';
  const known = new Map();
  async function lookUp() {
    const title = $('name').textContent, artist = $('by').textContent, key = `${title}|${artist}`;
    if (key === song) return;
    song = key; fits = styleFor(null, title);
    let info = known.get(key);
    if (info === undefined) { info = await desk.songinfo?.({ title, artist }) ?? null; if (info) known.set(key, info); }
    if (song === key) fits = styleFor(info, title);
  }
  const art = `<svg viewBox="0 0 120 134" aria-hidden="true">
<g class="all">
  <ellipse cx="38" cy="116" rx="17" ry="12" fill="${INK}" class="footl"/><ellipse cx="82" cy="116" rx="17" ry="12" fill="${INK}" class="footr"/>
  <ellipse cx="38" cy="118" rx="7" ry="5" fill="#f49ac1"/><ellipse cx="82" cy="118" rx="7" ry="5" fill="#f49ac1"/>
  <ellipse cx="60" cy="94" rx="31" ry="27" fill="${FUR}"/><path d="M31 87Q60 70 89 87L86 79Q60 64 34 79Z" fill="${INK}"/>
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
    <g class="wear w-xmas"><path d="M31 24Q44 -10 74 -4Q94 2 104 22Q86 12 88 25Z" fill="#d8333f"/><path d="M28 27Q60 8 92 27" stroke="#fff" stroke-width="11" stroke-linecap="round" fill="none"/><circle cx="105" cy="23" r="8" fill="#fff"/></g>
    <g class="wear w-disco"><path d="M23 31Q60 17 97 31" stroke="#ff4fc3" stroke-width="8" fill="none" stroke-linecap="round"/><g fill="#ffd166" opacity=".92"><path d="M28 44h29l-4 14q-12 6-21-2Z"/><path d="M63 44h29l-4 12q-9 8-21 2Z"/></g><path d="M57 46h6" stroke="#ffd166" stroke-width="3"/></g>
    <g class="wear w-rock"><g fill="#0b0810"><path d="M28 43h28l-5 14q-12 5-19-2Z"/><path d="M64 43h28l-4 12q-7 7-19 2Z"/></g><path d="M55 45h10" stroke="#0b0810" stroke-width="3"/><path d="M35 46l7 0" stroke="#fff" stroke-width="2" opacity=".6"/><path d="M44 17l5-22 7 16 6-19 6 19 8-15 2 21q-17-6-34 0Z" fill="#e8453c"/></g>
    <g class="wear w-hiphop"><path d="M27 28Q31 2 60 4Q89 2 93 28Z" style="fill:var(--a)"/><path d="M82 24q24-3 31 6q-16 5-31 3Z" style="fill:var(--a)"/><circle cx="60" cy="6" r="4" fill="#fff"/></g>
    <g class="wear w-latin"><g fill="#ff5d8f"><circle cx="30" cy="27" r="6"/><circle cx="39" cy="23" r="6"/><circle cx="40" cy="33" r="6"/><circle cx="30" cy="36" r="6"/></g><circle cx="35" cy="30" r="4.5" fill="#ffd166"/></g>
    <g class="wear w-dance"><rect x="29" y="43" width="62" height="13" rx="6" style="fill:var(--b)" opacity=".9"/><path d="M36 47h18" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g>
    <g class="wear w-chill"><path d="M46 81l14 7 14-7v15l-14-7-14 7Z" fill="#7a5cff" transform="translate(0 2)"/></g>
  </g>
  <g class="arml"><path d="M36 80Q16 84 17 103Q20 112 29 107Q33 94 43 90Z" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
    <g class="wear w-latin"><path d="M22 105L10 122" stroke="#c98a4b" stroke-width="4" stroke-linecap="round"/><ellipse cx="25" cy="100" rx="8" ry="10" fill="#e8453c" transform="rotate(40 25 100)"/><path d="M19 97q7 4 13 3" stroke="#ffd166" stroke-width="2.4" fill="none"/></g>
    <g class="wear w-dance"><path d="M22 105L6 84" style="stroke:var(--b)" stroke-width="5" stroke-linecap="round"/></g></g>
  <g class="armr"><path d="M84 80Q104 84 103 103Q100 112 91 107Q87 94 77 90Z" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
    <g class="wear w-latin"><path d="M98 105L110 122" stroke="#c98a4b" stroke-width="4" stroke-linecap="round"/><ellipse cx="95" cy="100" rx="8" ry="10" fill="#3fbf6f" transform="rotate(-40 95 100)"/><path d="M88 100q7 1 13-3" stroke="#ffd166" stroke-width="2.4" fill="none"/></g>
    <g class="wear w-dance"><path d="M98 105L114 84" style="stroke:var(--a)" stroke-width="5" stroke-linecap="round"/></g></g>
</g>
<g class="wear w-disco"><path d="M60 -30V-20" stroke="#aaa" stroke-width="1.5"/><g class="ball"><circle cx="60" cy="-10" r="11" fill="#cfd8ee"/><path d="M50 -14h20M49 -10h22M50 -6h20M55 -20q-5 10 0 20M65 -20q5 10 0 20M60 -21v22" stroke="#6c7694" stroke-width=".8" fill="none"/></g>
  <g class="glint" fill="#fff"><circle cx="41" cy="-14" r="2"/><circle cx="80" cy="-4" r="1.6"/><circle cx="76" cy="-22" r="1.3"/></g></g>
<g class="zzz" fill="#fff" font-weight="800" font-family="sans-serif"><text x="96" y="22" font-size="13">z</text><text x="106" y="11" font-size="17">z</text></g>
</svg>`;
  const make_ = id => {
    const el = make('div', 'panda'); el.id = id; el.innerHTML = art; el.hidden = true;
    const part_ = name => el.querySelector('.' + name);
    return { el, all: part_('all'), head: part_('head'), arml: part_('arml'), armr: part_('armr'), zzz: part_('zzz'), ball: part_('ball'), glint: part_('glint') };
  };
  const small = make_('panda'), big = make_('fpanda');
  document.body.append(small.el);
  full.append(big.el);

  let timer = null, last = 0, kick = 0, hitAt = 0, dropAt = 0, party = 0, t = 0, side = 1, quiet = 0;
  // Every joint is on a little spring: it eases into each move, overshoots a touch and settles, so nothing snaps.
  const spring = (stiff, damp) => ({ at: 0, speed: 0, stiff, damp });
  const joints = () => ({ jump: spring(70, 16), squash: spring(80, 17), lean: spring(30, 11), nod: spring(36, 12), dip: spring(60, 15), arml: spring(40, 12.5), armr: spring(40, 12.5) });
  function move(j, target, dt) {
    // small steps keep it steady even if a frame is late
    for (let left = dt; left > 0; left -= .008) {
      const step = Math.min(.008, left);
      j.speed += ((target - j.at) * j.stiff - j.speed * j.damp) * step;
      j.at += j.speed * step;
    }
    return j.at;
  }
  function pose(p, playing, dt) {
    const asleep = !playing && quiet > 1500, j = p.joints || (p.joints = joints());
    const partying = party > 0;
    const style = wear.value === 'auto' ? fits : wear.value;
    // it's December, so the hat goes on whatever else is worn (the cap and the spikes would poke through it)
    const hat = style === 'xmas' || (wear.value === 'auto' && new Date().getMonth() === 11 && !['hiphop', 'rock'].includes(style));
    for (const name of Object.keys(STYLES)) p.el.classList.toggle(`s-${name}`, name === 'xmas' ? hat : name === style);
    p.el.classList.toggle('asleep', asleep);
    p.el.classList.toggle('party', partying);
    p.el.classList.toggle('grin', partying || kick > .85);
    p.el.classList.toggle('blink', !asleep && !partying && t % 4.2 < .13);
    const sway = Math.sin(t * 2.2), breathe = Math.sin(t * (asleep ? 1.4 : 2.2));
    const jump = move(j.jump, partying ? Math.abs(Math.sin(party * 4.5)) * 9 : kick * 2.5, dt);
    const squash = move(j.squash, partying ? 0 : kick * .022 + breathe * .01, dt);
    const lean = move(j.lean, asleep ? 0 : playing ? (style === 'disco' ? side * 5 : sway * (style === 'latin' ? 5 : 3)) : 0, dt);
    p.all.setAttribute('transform', `translate(0 ${-Math.max(-2, jump)}) rotate(${lean} 60 120) translate(60 126) scale(${1 + squash} ${1 - squash}) translate(-60 -126)`);
    // the head nods from side to side, one way for each hit, trailing a little behind the body
    const nod = move(j.nod, asleep ? 14 + breathe * 2 : playing ? side * (3 + kick * 4) + sway * 2 : 0, dt);
    const dip = move(j.dip, asleep ? 6 : kick * (style === 'rock' ? 9 : style === 'hiphop' ? 5 : 1.8), dt);
    p.head.setAttribute('transform', `translate(0 ${dip}) rotate(${nod} 60 78)`);
    const up = partying ? 90 + Math.sin(party * 6) * 14 : null;
    // each outfit has its own way of dancing
    let l = 12 + kick * 18 + sway * 12, r = 12 + kick * 18 - sway * 12;
    if (style === 'disco') { l = side > 0 ? 82 : 2; r = side > 0 ? 2 : 82; }
    else if (style === 'rock') { l = 70 + kick * 10; r = 20; }
    else if (style === 'hiphop') { l = side > 0 ? 66 : 14; r = side > 0 ? 14 : 66; }
    else if (style === 'latin') { const shake = Math.sin(t * 13) * 9; l = 72 + sway * 18 + shake; r = 72 - sway * 18 - shake; }
    else if (style === 'dance') { l = 58 + kick * 14; r = 58 + kick * 14; }
    else if (style === 'chill') { l = 6 + sway * 8; r = 6 - sway * 8; }
    const left = move(j.arml, up ?? (playing ? l : breathe * 3), dt);
    const right = move(j.armr, partying ? 180 - up : playing ? r : breathe * 3, dt);
    p.ball.setAttribute('transform', `rotate(${Math.sin(t * 1.6) * 14} 60 -30)`);
    p.glint.style.opacity = .35 + .65 * Math.abs(Math.sin(t * 2.6));
    p.arml.setAttribute('transform', `rotate(${left} 38 84)`);
    p.armr.setAttribute('transform', `rotate(${-right} 82 84)`);
    p.zzz.style.opacity = asleep ? .5 + Math.sin(t * 2.4) * .4 : 0;
  }
  // where the small one sits: on top of the player if there's room, otherwise beside it
  function place_() {
    const host = $('p').classList.contains('off') ? null : $('p');
    if (!host || fs) return false;
    const r = host.getBoundingClientRect(), w = 84, h = w * 134 / 120;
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
    lookUp();
    const playing = $('art').classList.contains('playing'), hit = window.waveHit;
    quiet = playing ? 0 : quiet + passed;
    kick = Math.max(0, kick * .9 ** (passed / 30));
    if (playing && ear && hit && hit.at > hitAt) { hitAt = hit.at; kick = hit.power; side = -side; }
    if (window.waveDrop > dropAt) { if (now - window.waveDrop < 250) party = 2.6; dropAt = window.waveDrop; }
    party = Math.max(0, party - passed / 1000);
    t += passed / 1000 * (playing ? 1 : .7);
    small.el.hidden = !place_();
    big.el.hidden = !fs;
    if (!small.el.hidden) pose(small, playing, passed / 1000);
    if (fs) pose(big, playing, passed / 1000);
  }
  function apply() {
    const active = on.checked && !gaming;
    document.body.classList.toggle('petting', active);
    if (active && !timer) {
      let drawn = 0;
      const frame = now => { timer = requestAnimationFrame(frame); if (now - drawn > 14) { drawn = now; draw(); } };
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
.panda.asleep .open,.panda.blink:not(.grin) .open{display:none}.panda.asleep .shut,.panda.blink:not(.grin) .shut{display:inline}
/* outfits */
.panda .wear{display:none}
.panda.s-disco .w-disco,.panda.s-rock .w-rock,.panda.s-hiphop .w-hiphop,.panda.s-latin .w-latin,.panda.s-dance .w-dance,.panda.s-chill .w-chill,.panda.s-xmas .w-xmas{display:inline}
.panda.s-disco .open,.panda.s-rock .open,.panda.s-dance .open,.panda.s-disco .happy,.panda.s-rock .happy,.panda.s-dance .happy,.panda.s-disco .shut,.panda.s-rock .shut,.panda.s-dance .shut{visibility:hidden}
#fpanda{position:absolute;left:3vw;bottom:2vh;width:19vh;z-index:6}</style>`);
})();
