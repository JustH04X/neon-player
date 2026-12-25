// A wavy outline that dances with the music, spilling outside the player. Replaces the steady outline when on.
(() => {
  const card = $('glow').closest('label').parentElement;
  card.insertAdjacentHTML('beforeend', `<label><input type="checkbox" id="wave"> Wavy outline</label>
<label class="waveset"><span>Wave size</span><input type="range" id="wavesize" min="20" max="100" aria-label="How far the wave reaches"></label>`);
  card.insertAdjacentHTML('beforeend', '<small id="wavehears" class="waveset" role="status"></small>');
  const on = $('wave'), size = $('wavesize'), note = $('wavehears');
  // one line each for the player and the small card in the corner
  const lines = ['p', 'toast'].map(id => {
    const canvas = make('canvas');
    canvas.id = id === 'p' ? 'wavefx' : 'wavecard'; canvas.className = 'wavefx'; canvas.setAttribute('aria-hidden', 'true'); canvas.hidden = true;
    document.body.append(canvas);
    return { id, canvas, c: canvas.getContext('2d'), push: new Float32Array(id === 'p' ? 260 : 150), kick: 0, phase: 0, shown: 0, last: 0, drop: 0, seen: 0, sparks: [] };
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
  const draw = () => lines.forEach(drawLine);
  function drawLine(line) {
    const { id, canvas, c, push } = line, p = $(id), N = push.length, small = id === 'toast';
    const away = small ? !p.classList.contains('show') : p.classList.contains('off');
    const now = performance.now(), passed = Math.min(60, now - (line.last || now));
    line.last = now;
    if ($('full')?.hidden === false || gaming) { line.shown = 0; canvas.hidden = true; return; }
    // how much of the line is out: it swirls in and out over most of a second
    const step = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : passed / 900;
    line.shown = Math.max(0, Math.min(1, line.shown + (away ? -step : step)));
    if (away && !line.shown) { canvas.hidden = true; return; }
    const out = line.shown * line.shown * (3 - 2 * line.shown);
    const box = p.getBoundingClientRect(), w = box.width, h = box.height, ratio = devicePixelRatio || 1;
    const cw = Math.ceil(w + EDGE * 2), ch = Math.ceil(h + EDGE * 2);
    canvas.hidden = false;
    if (canvas.width !== Math.round(cw * ratio) || canvas.height !== Math.round(ch * ratio)) {
      canvas.width = Math.round(cw * ratio); canvas.height = Math.round(ch * ratio);
      canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
    }
    canvas.style.left = `${box.left - EDGE}px`; canvas.style.top = `${box.top - EDGE}px`;
    const playing = $('art').classList.contains('playing'), heard = playing && ear && window.waveLevels;
    // jumps on each drum hit and settles again; with no sound to go on it only sways, with no made-up beat
    const kick = line.kick = Math.max(heard ? window.waveKick || 0 : 0, line.kick * .8);
    // a beat drop sets everything off, then fades over a second and a half
    const fresh = heard && window.waveDrop > line.seen;
    if (fresh) line.seen = window.waveDrop;
    const drop = line.drop = fresh ? 1 : Math.max(0, line.drop - passed / 1500);
    const t = line.phase += passed / 1000 * (playing ? .5 + kick * 5 + drop * 7 : .25);
    const scale = +p.style.scale || 1, reach = size.value / 100 * (small ? 24 : 44), radius = Math.min(22 * scale, h / 2);
    // fewer ripples on the small card, so they stay the same size
    const ripples = small ? [6, 9, 3] : [11, 17, 5];
    c.setTransform(ratio, 0, 0, ratio, EDGE * ratio, EDGE * ratio);
    c.clearRect(-EDGE, -EDGE, cw, ch);
    const at = [];
    for (let i = 0; i < N; i++) {
      const s = i / N;
      // different parts of the line follow different pitches; whole waves so the ends meet
      const band = heard ? window.waveLevels[1 + Math.floor(Math.abs(((s * 6) % 2) - 1) * 30)] / 255 : .5;
      const wave = Math.sin(s * Math.PI * 2 * ripples[0] + t * 3.1) * .55 + Math.sin(s * Math.PI * 2 * ripples[1] - t * 4.3) * .3 + Math.sin(s * Math.PI * 2 * ripples[2] + t * 1.7) * .4;
      let want = wave * reach * (playing ? .16 + kick * 1.15 + band * band * .25 + drop * 1.1 : .12) + kick * reach * .75 + drop * drop * reach * 1.1;
      // mostly outwards, so it doesn't cross the buttons
      want = want > 0 ? want + 3 : Math.max(-4, want * .2 + 3);
      // out fast, back slower, so each hit reads as a punch
      push[i] += (want - push[i]) * (want > push[i] ? .85 : .25);
    }
    // the swirl: the line's front end runs round from the top middle, the tail following and flaring outwards
    const total = 2 * (w - 2 * radius) + 2 * (h - 2 * radius) + 2 * Math.PI * radius;
    const head = (w / 2 - radius) / total + (1 - out) * 1.25, count = Math.round(out * N);
    for (let k = 0; k <= count; k++) {
      const s = ((head - out + k / N) % 1 + 1) % 1;
      const far = push[Math.floor(s * N) % N] + (1 - out) * (1 - k / Math.max(1, count)) * 20;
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
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = tube;
    const layer = (width, alpha, blur, shade) => {
      c.lineWidth = width; c.globalAlpha = Math.min(1, alpha) * Math.min(1, out * 4); c.shadowColor = shade; c.shadowBlur = blur * bright * ratio; c.stroke();
    };
    layer(10 + kick * 10 + drop * 18, .3, 34, first);
    layer(5.5, .85, 24, second);
    layer(3.6 + kick * 2 + drop * 3, 1, 14, first);
    c.strokeStyle = '#fff'; layer(1, .7, 3, '#fff');
    // the drop: a shockwave ring racing outwards, and sparks thrown off the line
    if (fresh) for (let n = 0; n < (small ? 25 : 70); n++) {
      const [x, y, nx, ny] = around(Math.random(), w, h, radius), speed = 60 + Math.random() * 170;
      line.sparks.push({ x, y, vx: nx * speed + (Math.random() - .5) * 50, vy: ny * speed + (Math.random() - .5) * 50, life: 1, colour: n % 3 ? (n % 2 ? first : second) : '#fff' });
    }
    if (drop > 0) {
      const gone = 1 - drop, grow = gone * (small ? 45 : 100);
      c.beginPath(); c.roundRect(-grow, -grow, w + grow * 2, h + grow * 2, radius + grow);
      c.globalAlpha = drop * drop; c.strokeStyle = tube; c.lineWidth = 2 + drop * 7; c.shadowColor = second; c.shadowBlur = 30 * ratio; c.stroke();
    }
    line.sparks = line.sparks.filter(p => (p.life -= passed / 1100) > 0);
    for (const p of line.sparks) {
      p.x += p.vx * passed / 1000; p.y += p.vy * passed / 1000;
      c.beginPath(); c.arc(p.x, p.y, 1 + p.life * 2, 0, Math.PI * 2);
      c.globalAlpha = p.life; c.fillStyle = c.shadowColor = p.colour; c.shadowBlur = 12 * ratio; c.fill();
    }
    // a bright spark leading the way while it swirls
    if (out < 1 && at.length) {
      c.beginPath(); c.arc(...at[at.length - 1], 2.5, 0, Math.PI * 2);
      c.fillStyle = '#fff'; c.shadowColor = first; c.shadowBlur = 24 * ratio; c.globalAlpha = Math.min(1, out * 4); c.fill(); c.fill();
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
    if (active && !timer) timer = setInterval(draw, 30);
    if (!active && timer) { clearInterval(timer); timer = null; for (const { canvas } of lines) canvas.hidden = true; }
  }
  on.onchange = () => { localStorage.wave = on.checked ? 'on' : 'off'; apply(); };
  size.oninput = () => localStorage.wavesize = size.value;
  setInterval(apply, 1000);   // game mode can switch it off and on
  apply();
  document.head.insertAdjacentHTML('beforeend', `<style>.wavefx{position:fixed;z-index:6;pointer-events:none;margin:0}.wavefx[hidden]{display:none}
body.waving #p>.ring,body.waving #toast>.ring{visibility:hidden}
/* room for the waves so the screen edge doesn't cut them off */
body.waving #toast:not([style*=top]){top:30px;left:calc(100% - 290px)}.waveset[hidden]{display:none!important}</style>`);
})();
