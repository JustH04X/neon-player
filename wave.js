// A wavy outline that dances with the music, spilling outside the player. Replaces the steady outline when on.
(() => {
  const card = $('glow').closest('label').parentElement;
  card.insertAdjacentHTML('beforeend', `<label><input type="checkbox" id="wave"> Wavy outline</label>
<label class="waveset"><span>Wave size</span><input type="range" id="wavesize" min="20" max="100" aria-label="How far the wave reaches"></label>`);
  const on = $('wave'), size = $('wavesize');
  // one line each for the player and the small card in the corner
  const lines = ['p', 'toast'].map(id => {
    const canvas = make('canvas');
    canvas.id = id === 'p' ? 'wavefx' : 'wavecard'; canvas.className = 'wavefx'; canvas.setAttribute('aria-hidden', 'true'); canvas.hidden = true;
    document.body.append(canvas);
    return { id, canvas, c: canvas.getContext('2d'), push: new Float32Array(id === 'p' ? 260 : 150), beat: 0 };
  });
  on.checked = localStorage.wave === 'on'; size.value = localStorage.wavesize ?? 55;
  const EDGE = 60;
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
    if (away || $('full')?.hidden === false || gaming) { canvas.hidden = true; return; }
    const box = p.getBoundingClientRect(), w = box.width, h = box.height, ratio = devicePixelRatio || 1;
    const cw = Math.ceil(w + EDGE * 2), ch = Math.ceil(h + EDGE * 2);
    canvas.hidden = false;
    if (canvas.width !== Math.round(cw * ratio) || canvas.height !== Math.round(ch * ratio)) {
      canvas.width = Math.round(cw * ratio); canvas.height = Math.round(ch * ratio);
      canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
    }
    canvas.style.left = `${box.left - EDGE}px`; canvas.style.top = `${box.top - EDGE}px`;
    const playing = $('art').classList.contains('playing'), heard = playing && ear && window.waveLevels;
    // without the sound to go on, it still sways in time with a made-up beat
    const t = performance.now() / 1000, level = heard ? window.waveBeat || 0 : playing ? Math.max(0, Math.sin(t * 6.3)) ** 6 * .6 : 0;
    const beat = line.beat = Math.max(level, line.beat * .86);
    const scale = +p.style.scale || 1, reach = size.value / 100 * (small ? 22 : 34), radius = Math.min(22 * scale, h / 2);
    // fewer ripples on the small card, so they stay the same size
    const ripples = small ? [6, 9, 3] : [11, 17, 5];
    c.setTransform(ratio, 0, 0, ratio, EDGE * ratio, EDGE * ratio);
    c.clearRect(-EDGE, -EDGE, cw, ch);
    c.beginPath();
    for (let i = 0; i < N; i++) {
      const s = i / N;
      // different parts of the line follow different pitches; whole waves so the ends meet
      const band = heard ? window.waveLevels[1 + Math.floor(Math.abs(((s * 6) % 2) - 1) * 30)] / 255 : .5 + .5 * Math.sin(s * 37.7 + t * 2);
      const wave = Math.sin(s * Math.PI * 2 * ripples[0] + t * 3.1) * .55 + Math.sin(s * Math.PI * 2 * ripples[1] - t * 4.3) * .3 + Math.sin(s * Math.PI * 2 * ripples[2] + t * 1.7) * .4;
      let want = wave * reach * (playing ? .18 + beat * .6 + band * band * .45 : .12);
      // mostly outwards, so it doesn't cross the buttons
      want = want > 0 ? want + 3 : Math.max(-4, want * .2 + 3);
      push[i] += (want - push[i]) * .45;
      const [x, y, nx, ny] = around(s, w, h, radius);
      c[i ? 'lineTo' : 'moveTo'](x + nx * push[i], y + ny * push[i]);
    }
    c.closePath();
    // neon: a two-colour tube with a wide soft glow and a white-hot middle
    const tube = c.createLinearGradient(0, 0, w, h), first = hue('--a'), second = hue('--b');
    tube.addColorStop(0, first); tube.addColorStop(.5, second); tube.addColorStop(1, first);
    const bright = .6 + ($('glow').value || 50) / 125 + beat * .35;
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = tube;
    const layer = (width, alpha, blur, shade) => {
      c.lineWidth = width; c.globalAlpha = Math.min(1, alpha); c.shadowColor = shade; c.shadowBlur = blur * bright * ratio; c.stroke();
    };
    layer(10 + beat * 4, .3, 34, first);
    layer(5.5, .85, 24, second);
    layer(3.6, 1, 14, first);
    c.strokeStyle = '#fff'; layer(1, .7, 3, '#fff');
    c.globalAlpha = 1;
  }
  function apply() {
    const active = on.checked && !gaming;
    document.body.classList.toggle('waving', active);
    size.closest('label').hidden = !on.checked;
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
