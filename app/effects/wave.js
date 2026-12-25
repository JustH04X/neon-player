// A wavy outline that dances with the music, spilling outside the player. Replaces the steady outline when on.
(() => {
  const card = $('glow').closest('label').parentElement;
  card.insertAdjacentHTML('beforeend', `<label><input type="checkbox" id="wave"> Wavy outline</label>
<label class="waveset"><span>Wave size</span><input type="range" id="wavesize" min="20" max="100" aria-label="How far the wave reaches"></label>`);
  card.insertAdjacentHTML('beforeend', '<small id="wavehears" class="waveset" role="status"></small>');
  const on = $('wave'), size = $('wavesize'), note = $('wavehears');
  card.insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="thumpy"> Small bump with the beat</label>');
  const thumpy = $('thumpy');
  thumpy.checked = localStorage.thumpy !== 'off';
  thumpy.onchange = () => localStorage.thumpy = thumpy.checked ? 'on' : 'off';
  // see each drop effect without waiting for one
  let turn = 0;
  card.insertAdjacentHTML('beforeend', '<button type="button" class="btn" id="trydrop">Preview a beat drop</button>');
  $('trydrop').onclick = () => {
    if (!$('wave').checked) return say('Turn on Wavy outline to see it here.');
    window.dropNext = DROP_KINDS[turn++ % DROP_KINDS.length];
    window.waveDrop = performance.now();
    say(`Beat drop: ${window.dropNext}`);
    setTimeout(() => window.dropNext = '', 200);
  };
  // one line each for the player and the small card in the corner
  const lines = ['p', 'toast'].map(id => {
    const canvas = make('canvas');
    canvas.id = id === 'p' ? 'wavefx' : 'wavecard'; canvas.className = 'wavefx'; canvas.setAttribute('aria-hidden', 'true'); canvas.hidden = true;
    document.body.append(canvas);
    return { id, canvas, c: canvas.getContext('2d'), push: new Float32Array(id === 'p' ? 260 : 150), kick: 0, phase: 0, shown: 0, last: 0, drop: 0, seen: 0, hitAt: 0, effect: null, echoes: [] };
  });
  on.checked = localStorage.wave === 'on'; size.value = localStorage.wavesize ?? 55;
  const EDGE = 130;
  let timer = null;
  // the point a fraction of the way round a rounded rectangle, and which way is outwards there
  function around(s, w, h, r) {
    const across = w - 2 * r, down = h - 2 * r, bend = Math.PI * r / 2, total = 2 * across + 2 * down + 4 * bend;
    let d = s * total;
    const parts = [[across, t => [r + t, 0, 0, -1]], [bend, t => turn(w - r, r, -Math.PI / 2 + t / r)],
      [down, t => [w, r + t, 1, 0]], [bend, t => turn(w - r, h - r, t / r)],
      [across, t => [w - r - t, h, 0, 1]], [bend, t => turn(r, h - r, Math.PI / 2 + t / r)],
      [down, t => [0, h - r - t, -1, 0]], [bend, t => turn(r, r, Math.PI + t / r)]];
    function turn(x, y, a) { return [x + r * Math.cos(a), y + r * Math.sin(a), Math.cos(a), Math.sin(a)]; }
    for (const [length, at] of parts) { if (d <= length) return at(d); d -= length; }
    return [r, 0, 0, -1];
  }
  // the theme's own colours, worked out to something the canvas understands
  const probe = make('i'); probe.hidden = true; document.body.append(probe);
  const hue = name => { probe.style.color = `var(${name}, #ff2fb9)`; return getComputedStyle(probe).color; };
  // pointed peaks rather than rounded ones
  const spike = x => { const v = Math.asin(Math.sin(x)) * 2 / Math.PI; return Math.sign(v) * Math.abs(v) ** 1.6 * 1.25; };
  const draw = () => lines.forEach(drawLine);
  function drawLine(line) {
    const { id, canvas, c, push } = line, p = $(id), N = push.length, small = id === 'toast';
    const away = small ? !p.classList.contains('show') : p.classList.contains('off');
    const now = performance.now(), passed = Math.min(60, now - (line.last || now));
    line.last = now;
    if ($('full')?.hidden === false || gaming) { p.style.transform = ''; line.shown = 0; canvas.hidden = true; return; }
    // how much of the line is out: it swirls in and out over most of a second
    const step = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : passed / 900;
    line.shown = Math.max(0, Math.min(1, line.shown + (away ? -step : step)));
    if (away && !line.shown) { canvas.hidden = true; return; }
    const out = line.shown * line.shown * (3 - 2 * line.shown);
    const box = p.getBoundingClientRect(), w = box.width, h = box.height, ratio = devicePixelRatio || 1;
    const cw = Math.ceil((w + EDGE * 2) / 64) * 64 + 64, ch = Math.ceil((h + EDGE * 2) / 64) * 64 + 64;
    canvas.hidden = false;
    if (canvas.width !== Math.round(cw * ratio) || canvas.height !== Math.round(ch * ratio)) {
      canvas.width = Math.round(cw * ratio); canvas.height = Math.round(ch * ratio);
      canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
    }
    canvas.style.left = `${box.left - EDGE}px`; canvas.style.top = `${box.top - EDGE}px`;
    const playing = $('art').classList.contains('playing'), heard = playing && ear && window.waveLevels;
    // jumps on each drum hit and settles again; with no sound to go on it only sways, with no made-up beat
    const hit = window.waveHit, struck = heard && hit && hit.at > line.hitAt ? (line.hitAt = hit.at, hit.power) : 0;
    const kick = line.kick = Math.max(struck, line.kick * .74 ** (passed / 30));
    if (struck > .55) line.echoes.push({ age: 0, power: struck });
    // a beat drop sets everything off, then fades over a second and a half
    const fresh = window.waveDrop > line.seen && now - window.waveDrop < 250;
    if (fresh) line.seen = window.waveDrop;
    const drop = line.drop = fresh ? 1 : Math.max(0, line.drop - passed / 1500);
    const t = line.phase += passed / 1000 * (playing ? .15 + kick * 5 + drop * 7 : .1);
    const scale = +p.style.scale || 1, reach = size.value / 100 * (small ? 30 : 56), radius = Math.min((parseFloat(getComputedStyle(p).borderTopLeftRadius) || 22) * scale, h / 2);
    // fewer ripples on the small card, so they stay the same size
    const ripples = small ? [8, 13, 3] : [15, 24, 6];
    c.setTransform(ratio, 0, 0, ratio, EDGE * ratio, EDGE * ratio);
    c.clearRect(-EDGE, -EDGE, cw, ch);
    const at = [];
    for (let i = 0; i < N; i++) {
      const s = i / N;
      // different parts of the line follow different pitches; whole waves so the ends meet
      const band = heard ? window.waveLevels[1 + Math.floor(Math.abs(((s * 6) % 2) - 1) * 30)] / 255 : .5;
      const wave = spike(s * Math.PI * 2 * ripples[0] + t * 3.1) * .7 + spike(s * Math.PI * 2 * ripples[1] - t * 4.3) * .4 + spike(s * Math.PI * 2 * ripples[2] + t * 1.7) * .35;
      let want = wave * reach * (playing ? .06 + kick * (.9 + band * .4) + drop * 1.2 : .06) + kick * reach * 1.15 + drop * drop * reach * 1.1;
      // mostly outwards, so it doesn't cross the buttons
      want = want > 0 ? Math.min(EDGE - 25, want + 5) : Math.max(-4, want * .2 + 5);
      // out fast, back slower, so each hit reads as a punch
      // (timed, so it moves the same however fast the screen redraws)
      push[i] += (want - push[i]) * (1 - (want > push[i] ? .12 : .6) ** (passed / 30));
    }
    // the swirl: the line's front end runs round from the top middle, the tail following and flaring outwards
    const total = 2 * (w - 2 * radius) + 2 * (h - 2 * radius) + 2 * Math.PI * radius;
    const head = (w / 2 - radius) / total + (1 - out) * 1.25, count = Math.max(1, Math.ceil(out * N));
    for (let k = 0; k <= count; k++) {
      // the last point sits exactly at the front, so the line grows smoothly and not in steps
      const along = Math.min(out, k / N), s = ((head - out + along) % 1 + 1) % 1, i = Math.floor(s * N), mix = s * N - i;
      const far = push[i % N] * (1 - mix) + push[(i + 1) % N] * mix + (1 - out) * (1 - k / count) * 20;
      const [x, y, nx, ny] = around(s, w, h, radius);
      at.push([x + nx * far, y + ny * far]);
    }
    c.beginPath();
    at.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](x, y));
    if (out === 1) c.closePath();
    // neon: a two-colour tube with a wide soft glow and a white-hot middle
    const tube = c.createLinearGradient(0, 0, w, h), first = hue('--a'), second = hue('--b');
    tube.addColorStop(0, first); tube.addColorStop(.5, second); tube.addColorStop(1, first);
    const bright = .6 + ($('glow').value || 50) / 125 + kick * .8 + drop;
    c.lineJoin = 'miter'; c.miterLimit = 4; c.lineCap = 'round';
    c.strokeStyle = tube;
    c.shadowBlur = 0;
    const layer = (width, alpha) => { c.lineWidth = width; c.globalAlpha = Math.min(1, alpha) * Math.min(1, out * 4); c.stroke(); };
    const wide = 8 + kick * 8 + drop * 16;
    c.lineJoin = 'round';   // soft glow, sharp tube
    layer(wide + 18 * bright, .05 * bright);
    layer(wide + 8 * bright, .09 * bright);
    layer(wide, .2);
    c.lineJoin = 'miter';
    layer(4.2, .85);
    layer(2.6 + kick * 1.6 + drop * 2.5, 1);
    c.strokeStyle = '#fff'; layer(.9, .9);
    // every hit sends a copy of the outline flying out, and a drop leaves ripples behind it, like water
    if (fresh) for (let n = 1; n <= 5; n++) line.echoes.push({ age: -n * .3, power: 1.1 - n * .14, water: true });
    line.echoes = line.echoes.filter(e => (e.age += passed / (e.water ? 950 : 330)) < 1);
    for (const e of line.echoes) {
      if (e.age < 0) continue;
      const grow = 6 + (1 - (1 - e.age) ** (e.water ? 2 : 3)) * (e.water ? (small ? 70 : 115) : reach * 2.1);
      c.beginPath();
      if (e.water) {
        // a wobbling ring that settles as it spreads
        for (let i = 0; i <= 120; i++) {
          const [x, y, nx, ny] = around(i / 120 % 1, w, h, radius), far = grow + Math.sin(i / 120 * Math.PI * 2 * (small ? 9 : 16) - e.age * 14) * 6 * (1 - e.age);
          c[i ? 'lineTo' : 'moveTo'](x + nx * far, y + ny * far);
        }
      } else c.roundRect(-grow, -grow, w + grow * 2, h + grow * 2, radius + grow);
      c.globalAlpha = Math.min(1, (1 - e.age) ** 1.5 * e.power * .8); c.strokeStyle = tube; c.lineWidth = 1 + (1 - e.age) * (e.water ? 3 : 5); c.stroke();
      c.globalAlpha *= .25; c.lineWidth *= 3.5; c.stroke();
    }
    // the box gives a little nudge too, but holds still while you're pointing at it, so buttons stay put
    const busy = unlocked || p.matches(':hover') || (!small && (over || inMenu()));
    const nudge = thumpy.checked && !busy && kick > .15 ? kick * .008 : 0;
    p.style.transform = nudge ? `translate(${p.offsetWidth / 2 * -nudge}px,${p.offsetHeight / 2 * -nudge}px) scale(${1 + nudge})` : '';
    // the drop's show, thrown off round the box
    if (fresh) line.effect = dropShow(line.seen, { c, box: { x: 0, y: 0, w, h }, far: small ? 60 : 105, size: small ? 2.5 : 3.5, amount: small ? .5 : 1, colours: ['#fff', first, second, '#ffd166'] });
    if (line.effect) {
      c.globalAlpha = 1; c.shadowBlur = 0;
      if (!line.effect(passed)) line.effect = null;
    }
    // a bright spark leading the way while it swirls
    if (out < 1 && at.length) {
      c.beginPath(); c.arc(...at[at.length - 1], 2.5, 0, Math.PI * 2);
      c.fillStyle = '#fff'; c.globalAlpha = Math.min(1, out * 4); c.fill();
      c.beginPath(); c.arc(...at[at.length - 1], 7, 0, Math.PI * 2); c.fillStyle = first; c.globalAlpha *= .35; c.fill();
    }
    c.globalAlpha = 1;
  }
  function apply() {
    const active = on.checked && !gaming;
    document.body.classList.toggle('waving', active);
    size.closest('label').hidden = note.hidden = !on.checked;
    const words = ear ? 'Following the drum hits.' : deaf ? 'Can’t hear this music, so it only sways. Set “Visualiser and wave hear” to All PC sound.'
      : $('art').classList.contains('playing') ? 'Not hearing the music yet, so it only sways.' : 'Play a song and it follows the beat.';
    if (note.textContent !== words) note.textContent = words;
    if (active && !timer) {
      let drawn = 0;
      // in step with the screen, at no more than about 60 a second
      const frame = now => { timer = requestAnimationFrame(frame); if (now - drawn > 14) { drawn = now; draw(); } };
      timer = requestAnimationFrame(frame);
    }
    if (!active && timer) { cancelAnimationFrame(timer); timer = null; for (const { canvas, id } of lines) { canvas.hidden = true; $(id).style.transform = ''; } }
  }
  on.onchange = () => { localStorage.wave = on.checked ? 'on' : 'off'; apply(); };
  size.oninput = () => localStorage.wavesize = size.value;
  setInterval(apply, 1000);   // game mode can switch it off and on
  apply();
  document.head.insertAdjacentHTML('beforeend', `<style>.wavefx{position:fixed;z-index:0;pointer-events:none;margin:0}.wavefx[hidden]{display:none}
body.waving #p>.ring,body.waving #toast>.ring{visibility:hidden}
/* room for the waves so the screen edge doesn't cut them off */
body.waving #toast:not([style*=top]){top:30px;left:calc(100% - 290px)}.waveset[hidden]{display:none!important}</style>`);
})();
