// What happens on a beat drop. One of these is picked at random each time, never the same twice running,
// and the player, the small card and full screen all show the same one.
(() => {
  const KINDS = ['confetti', 'fireworks', 'lightning', 'stars', 'beams', 'rings'];
  let stamp = 0, kind = '';
  const rand = (from, to) => from + Math.random() * (to - from);
  // a spot on the edge of the box, with the way out from there
  function edge(box) {
    const d = Math.random() * 2 * (box.w + box.h);
    if (d < box.w) return [box.x + d, box.y, 0, -1];
    if (d < box.w + box.h) return [box.x + box.w, box.y + d - box.w, 1, 0];
    if (d < 2 * box.w + box.h) return [box.x + d - box.w - box.h, box.y + box.h, 0, 1];
    return [box.x, box.y + d - 2 * box.w - box.h, -1, 0];
  }
  function star(c, x, y, r, turn) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = turn + i * Math.PI / 5, far = i % 2 ? r * .45 : r;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * far, y + Math.sin(a) * far);
    }
    c.closePath(); c.fill();
  }
  // box: what to burst around. far: how far things travel, in pixels. size: how big the bits are. Returns a draw(passed) that says whether it's still going.
  window.dropShow = (at, { c, box, far, size, amount, colours }) => {
    if (at !== stamp) {
      stamp = at;
      const others = KINDS.filter(k => k !== kind);
      kind = window.dropNext || others[Math.floor(Math.random() * others.length)];
    }
    const which = kind, shade = () => colours[Math.floor(Math.random() * colours.length)];
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2, bits = [];
    let age = 0;
    const many = n => Math.round(n * amount);
    if (which === 'confetti' || which === 'stars') for (let n = 0; n < many(which === 'stars' ? 55 : 130); n++) {
      const [x, y, nx, ny] = edge(box), speed = rand(.6, 1.9) * far;
      bits.push({ x, y, vx: nx * speed + rand(-.4, .4) * far, vy: ny * speed + rand(-.4, .4) * far - (which === 'confetti' ? far * .7 : 0),
        turn: rand(0, 6), spin: rand(-9, 9), shade: shade(), big: rand(.6, 1.4) });
    }
    if (which === 'fireworks') for (let n = 0; n < 5; n++) {
      const [x, y, nx, ny] = edge(box), out = rand(.25, .8) * far, colour = shade();
      for (let i = 0; i < many(34); i++) {
        const a = rand(0, Math.PI * 2), speed = rand(.3, 1) * far;
        bits.push({ x: x + nx * out, y: y + ny * out, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, wait: n * .16, shade: colour });
      }
    }
    if (which === 'lightning') for (let n = 0; n < many(22); n++) {
      let [x, y, nx, ny] = edge(box);
      const path = [[x, y]];
      for (let i = 1; i <= 6; i++) path.push([x + nx * far * i / 6 + rand(-.13, .13) * far, y + ny * far * i / 6 + rand(-.13, .13) * far]);
      bits.push({ path, wait: rand(0, .45), shade: shade() });
    }
    if (which === 'beams') for (let n = 0; n < 16; n++) bits.push({ a: n / 16 * Math.PI * 2, wide: rand(.04, .11), shade: colours[n % colours.length] });
    return passed => {
      const s = passed / 1000;
      age += s;
      const length = which === 'confetti' ? 2.4 : 1.6, fade = Math.max(0, 1 - age / length);
      if (!fade) return false;
      c.save();
      c.lineCap = c.lineJoin = 'round';
      if (which === 'confetti' || which === 'stars') for (const b of bits) {
        b.vy += (which === 'confetti' ? far * 1.9 : 0) * s; b.vx *= .98; b.vy *= .985;
        b.x += b.vx * s; b.y += b.vy * s; b.turn += b.spin * s;
        c.globalAlpha = Math.min(1, fade * 2.5); c.fillStyle = b.shade;
        if (which === 'stars') { c.shadowColor = b.shade; c.shadowBlur = 10; star(c, b.x, b.y, size * 2 * b.big * (.4 + fade), b.turn); }
        else {
          c.save(); c.translate(b.x, b.y); c.rotate(b.turn); c.scale(1, Math.abs(Math.sin(b.turn * 1.7)) + .15);
          c.fillRect(-size * 1.4, -size * .8, size * 2.8, size * 1.6); c.restore();
        }
      }
      if (which === 'fireworks') for (const b of bits) {
        const gone = age - b.wait;
        if (gone < 0 || gone > 1) continue;
        b.vx *= .96; b.vy = b.vy * .96 + far * .5 * s; b.x += b.vx * s; b.y += b.vy * s;
        c.globalAlpha = 1 - gone; c.strokeStyle = b.shade; c.lineWidth = size * .8 * (1 - gone) + 1;
        c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * .07, b.y - b.vy * .07); c.stroke();
      }
      if (which === 'lightning') for (const b of bits) {
        const gone = age - b.wait;
        if (gone < 0 || gone > .55) continue;
        c.beginPath(); b.path.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
        for (const [width, alpha, colour] of [[size * 2.6, .3, b.shade], [size * .9, .9, b.shade], [size * .35, 1, '#fff']]) {
          c.globalAlpha = alpha * (1 - gone / .55); c.strokeStyle = colour; c.lineWidth = width; c.stroke();
        }
      }
      if (which === 'beams') {
        const inner = Math.min(box.w, box.h) * .5, outer = Math.max(box.w, box.h) / 2 + far * (.4 + age);
        c.globalCompositeOperation = 'lighter';
        for (const b of bits) {
          const a = b.a + age * .7;
          c.beginPath(); c.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
          c.arc(cx, cy, outer, a - b.wide, a + b.wide); c.closePath();
          c.globalAlpha = .38 * fade; c.fillStyle = b.shade; c.fill();
        }
      }
      if (which === 'rings') for (let n = 0; n < 4; n++) {
        const gone = (age - n * .16) / .9;
        if (gone <= 0 || gone >= 1) continue;
        const grow = gone * far * 1.2;
        c.beginPath(); c.roundRect(box.x - grow, box.y - grow, box.w + grow * 2, box.h + grow * 2, 24 + grow);
        c.globalAlpha = (1 - gone) * .85; c.strokeStyle = colours[n % colours.length]; c.lineWidth = (1 - gone) * size * 2.4 + 1;
        c.shadowColor = c.strokeStyle; c.shadowBlur = 24; c.stroke();
      }
      c.restore();
      return true;
    };
  };
  window.DROP_KINDS = KINDS;
})();
