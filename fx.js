// Full screen comes alive with the music: a neon edge, spectrum, rings off the cover on each hit, confetti on a drop.
(() => {
  $('wave').closest('label').parentElement.insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="fx"> Full screen music effects</label>');
  const on = $('fx');
  on.checked = localStorage.fx !== 'off';
  const canvas = make('canvas'), c = canvas.getContext('2d');
  canvas.id = 'fullfx'; canvas.setAttribute('aria-hidden', 'true');
  part('.top').before(canvas);
  const colour = make('i'); colour.hidden = true; document.body.append(colour);
  const hue = name => { colour.style.color = `var(${name}, #ff2fb9)`; return getComputedStyle(colour).color; };
  let timer = null, last = 0, kick = 0, drop = 0, hitAt = 0, dropAt = 0, t = 0, rings = [], effect = null;
  const bars = new Float32Array(48);

  function draw() {
    const now = performance.now(), passed = Math.min(60, now - (last || now));
    last = now;
    const w = full.clientWidth, h = full.clientHeight, k = h / 900;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    c.clearRect(0, 0, w, h);
    const levels = ear && window.waveLevels, playing = $('art').classList.contains('playing');
    const hit = window.waveHit, cover = part('.covers .p0');
    let fresh = 0, burst = false;
    if (levels && hit && hit.at > hitAt) { hitAt = hit.at; fresh = hit.power; }
    if (window.waveDrop > dropAt && now - window.waveDrop < 250) { dropAt = window.waveDrop; burst = true; drop = 1; }
    kick = Math.max(fresh, kick * .74 ** (passed / 30));
    drop = Math.max(0, drop - passed / 1800);
    t += passed / 1000 * (playing ? .15 + kick * 5 + drop * 6 : .1);
    const first = hue('--a'), second = hue('--b');
    const cx = w / 2, cy = h * .66;
    c.globalCompositeOperation = 'lighter';

    // a soft swell of colour behind the cover
    const swell = c.createRadialGradient(cx, cy, 0, cx, cy, h * (.35 + kick * .12 + drop * .35));
    swell.addColorStop(0, first); swell.addColorStop(1, 'transparent');
    c.globalAlpha = .06 + kick * .14 + drop * .3; c.fillStyle = swell; c.fillRect(0, 0, w, h);

    // spectrum rising from the bottom, low notes in the middle
    const up = c.createLinearGradient(0, h, 0, h * .75);
    up.addColorStop(0, first); up.addColorStop(1, second);
    c.fillStyle = up;
    const step = w / 2 / bars.length;
    for (let i = 0; i < bars.length; i++) {
      const loud = levels && playing ? (levels[1 + Math.floor(i * 1.7)] / 255) ** 2 : 0;
      bars[i] = Math.max(loud, bars[i] * .87);
      const tall = 3 + bars[i] * h * (.17 + drop * .1);
      c.globalAlpha = .28 + bars[i] * .4;
      for (const x of [cx + i * step + 2, cx - (i + 1) * step + 2]) c.fillRect(x, h - tall, step - 4, tall);
    }

    // a neon line round the screen that punches inwards
    const inset = 16, across = w - inset * 2, down = h - inset * 2, total = 2 * (across + down);
    c.beginPath();
    for (let i = 0; i <= 700; i++) {
      let d = i / 700 * total, x, y, nx = 0, ny = 0;
      if (d < across) { x = inset + d; y = inset; ny = 1; }
      else if ((d -= across) < down) { x = w - inset; y = inset + d; nx = -1; }
      else if ((d -= down) < across) { x = w - inset - d; y = h - inset; ny = -1; }
      else { x = inset; y = h - inset - (d - across); nx = 1; }
      const s = i / 700 * Math.PI * 2;
      // flat at the corners, so the two sides don't tangle
      const corner = Math.min(1, Math.min(Math.abs(x - inset), Math.abs(w - inset - x)) / 60 + Math.min(Math.abs(y - inset), Math.abs(h - inset - y)) / 60);
      const spike = x => { const v = Math.asin(Math.sin(x)) * 2 / Math.PI; return Math.sign(v) * Math.abs(v) ** 1.6 * 1.25; };
      const wave = spike(s * 31 + t * 3.1) * .7 + spike(s * 53 - t * 4.3) * .4 + spike(s * 12 + t * 1.7) * .35;
      const far = Math.max(-8, wave * k * (2 + kick * 48 + drop * 40) + kick * k * 26) * corner;
      c[i ? 'lineTo' : 'moveTo'](x + nx * far, y + ny * far);
    }
    c.lineJoin = 'miter'; c.miterLimit = 4;
    for (const [width, alpha, shade] of [[18 + kick * 16 + drop * 20, .1, first], [8 + kick * 5, .28, second], [3.5, .9, first], [1.2, .8, '#fff']]) {
      c.lineWidth = width; c.globalAlpha = alpha; c.strokeStyle = shade; c.stroke();
    }

    // rings thrown off the cover on each solid hit
    if (fresh > .55) rings.push({ age: 0, power: fresh });
    rings = rings.filter(r => (r.age += passed / 800) < 1);
    for (const r of rings) if (r.age > 0) {
      c.beginPath(); c.arc(cx, cy, h * (.09 + r.age * .22 * r.power), 0, Math.PI * 2);
      c.globalAlpha = (1 - r.age) * .6; c.lineWidth = (1 - r.age) * 7 * r.power + 1; c.strokeStyle = r.power > 1 ? second : first; c.stroke();
    }

    // the drop's show, bursting from around the cover
    c.globalCompositeOperation = 'source-over';
    const around_ = h * .085;
    if (burst) for (let n = 1; n <= 5; n++) rings.push({ age: -n * .35, power: 2.6 - n * .2 });
    if (burst) effect = dropShow(dropAt, { c, box: { x: cx - around_, y: cy - around_, w: around_ * 2, h: around_ * 2 }, far: 430 * k, size: 6 * k, amount: 1.4, colours: ['#fff', first, second, '#ffd166'] });
    if (effect) { c.globalAlpha = 1; if (!effect(passed)) effect = null; }
    c.globalAlpha = 1;
    // the cover and the clock jump with it
    if (cover) cover.style.scale = 1 + kick * .17 + drop * .16;
    part('#fclock').style.scale = 1 + kick * .07 + drop * .1;
    for (const other of part('.covers').children) if (other !== cover) other.style.scale = '';
  }
  function apply() {
    const active = !!fs && on.checked && !gaming && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.body.classList.toggle('fxing', active);
    if (active && !timer) {
      last = 0; let drawn = 0;
      const frame = now => { timer = requestAnimationFrame(frame); if (now - drawn > 14) { drawn = now; draw(); } };
      timer = requestAnimationFrame(frame);
    }
    if (!active && timer) {
      cancelAnimationFrame(timer); timer = null; rings = []; effect = null; kick = drop = 0; c.clearRect(0, 0, canvas.width, canvas.height);
      for (const el of [...part('.covers').children, part('#fclock')]) el.style.scale = '';
    }
  }
  on.onchange = () => { localStorage.fx = on.checked ? 'on' : 'off'; apply(); };
  new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  setInterval(apply, 1000);
  apply();
  document.head.insertAdjacentHTML('beforeend', '<style>#fullfx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;margin:0}body.fxing #full .edge{opacity:.25}body.fxing #full>.pulse{display:none}</style>');
})();
