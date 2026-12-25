// Copies a picture of what's playing, ready to paste into Discord or anywhere else
(() => {
  const W = 1200, H = 630;
  const load = src => new Promise(done => { if (!src) return done(null); const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
  const rounded = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  // square crop from the middle, so wide video thumbnails don't stretch
  const square = (c, img, x, y, size) => { const s = Math.min(img.width, img.height); c.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, x, y, size, size); };
  // up to two lines, smaller if it has to be, with … when it still won't fit
  function fit(c, text, width, sizes) {
    for (const size of sizes) {
      c.font = `800 ${size}px Figtree, system-ui, sans-serif`;
      const lines = [''];
      for (const word of text.split(/\s+/)) {
        const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (c.measureText(next).width <= width || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(word);
      }
      const trim = l => { if (c.measureText(l).width <= width) return l; while (l && c.measureText(`${l}…`).width > width) l = l.slice(0, -1); return `${l}…`; };
      if ((lines.length <= 2 && lines.every(l => c.measureText(l).width <= width)) || size === sizes.at(-1))
        return { size, lines: lines.slice(0, 2).map((l, i) => trim(i === 1 && lines.length > 2 ? `${l}…` : l)) };
    }
  }
  async function draw(song) {
    await document.fonts.ready;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d'), css = getComputedStyle(document.body);
    const tone = (name, spare) => css.getPropertyValue(name).trim() || spare;
    const a = tone('--a', '#ff4fd8'), b = tone('--b', '#5cf2ff'), bg = tone('--bg', '#190b2e');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    if (song.img) { c.save(); c.filter = 'blur(48px) saturate(1.5)'; c.globalAlpha = .75; square(c, song.img, -80, -365, 1360); c.restore(); }
    const shade = c.createLinearGradient(0, 0, W, H);
    shade.addColorStop(0, '#0007'); shade.addColorStop(1, '#000c');
    c.fillStyle = shade; c.fillRect(0, 0, W, H);
    for (const [x, y, colour] of [[0, H, a], [W, 0, b]]) {
      const glow = c.createRadialGradient(x, y, 0, x, y, 620);
      glow.addColorStop(0, colour); glow.addColorStop(1, 'transparent');
      c.globalAlpha = .38; c.fillStyle = glow; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    }
    const edge = c.createLinearGradient(0, H, W, 0);
    edge.addColorStop(0, a); edge.addColorStop(1, b);
    c.strokeStyle = edge; c.lineWidth = 5; c.shadowColor = a; c.shadowBlur = 28;
    rounded(c, 22, 22, W - 44, H - 44, 38); c.stroke(); c.shadowBlur = 0;

    // the record, sliding out of its sleeve
    const vx = 505, vy = 315, R = 196;
    c.shadowColor = '#000b'; c.shadowBlur = 40; c.fillStyle = '#0c0a10'; c.beginPath(); c.arc(vx, vy, R, 0, 7); c.fill(); c.shadowBlur = 0;
    c.lineWidth = 1.5;
    for (let r = R - 10; r > 80; r -= 7) { c.strokeStyle = '#ffffff17'; c.beginPath(); c.arc(vx, vy, r, 0, 7); c.stroke(); }
    c.lineWidth = 26; c.strokeStyle = '#ffffff14'; c.beginPath(); c.arc(vx, vy, 140, -1, -.25); c.stroke();
    c.save(); c.beginPath(); c.arc(vx, vy, 72, 0, 7); c.clip();
    if (song.img) square(c, song.img, vx - 72, vy - 72, 144); else { c.fillStyle = edge; c.fillRect(vx - 72, vy - 72, 144, 144); }
    c.restore(); c.fillStyle = bg; c.beginPath(); c.arc(vx, vy, 9, 0, 7); c.fill();

    const x = 72, y = 105, S = 420;
    c.shadowColor = a; c.shadowBlur = 55; c.fillStyle = bg; rounded(c, x, y, S, S, 28); c.fill(); c.shadowBlur = 0;
    c.save(); rounded(c, x, y, S, S, 28); c.clip();
    if (song.img) square(c, song.img, x, y, S);
    else { c.fillStyle = edge; c.fillRect(x, y, S, S); c.fillStyle = '#fff'; c.font = '800 180px Figtree, sans-serif'; c.textAlign = 'center'; c.fillText([...song.title][0] || '♪', x + S / 2, y + S / 2 + 62); c.textAlign = 'left'; }
    c.restore();
    c.strokeStyle = '#ffffff55'; c.lineWidth = 2; rounded(c, x, y, S, S, 28); c.stroke();

    const tx = 750, width = 382;
    c.fillStyle = b; c.font = '700 22px Figtree, sans-serif'; c.letterSpacing = '6px'; c.fillText('NOW PLAYING', tx, 158); c.letterSpacing = '0px';
    const title = fit(c, song.title, width, [60, 52, 44, 38, 32]);
    c.fillStyle = '#fff'; c.shadowColor = '#000a'; c.shadowBlur = 16;
    title.lines.forEach((line, i) => c.fillText(line, tx, 225 + i * (title.size + 8)));
    const under = 225 + (title.lines.length - 1) * (title.size + 8) + 48;
    const by = fit(c, song.artist, width, [32]);
    c.font = '600 30px Figtree, sans-serif'; c.fillStyle = '#ffffffc4'; c.fillText(by.lines[0] + (by.lines[1] ? '…' : ''), tx, under); c.shadowBlur = 0;
    // scan to open this exact song
    if (song.link) {
      const squares = qrModules(song.link), side = 232, qx = tx, qy = 352, step = Math.floor((side - 22) / squares.length), pad = (side - step * squares.length) / 2;
      c.fillStyle = '#fff'; rounded(c, qx, qy, side, side, 18); c.fill();
      c.fillStyle = '#12081f';
      squares.forEach((row, r) => row.forEach((dark, col) => { if (dark) c.fillRect(qx + pad + col * step, qy + pad + r * step, step, step); }));
      c.fillStyle = '#fff'; c.font = '800 28px Figtree, sans-serif'; c.fillText('Scan to', qx + side + 24, qy + 110); c.fillText('listen', qx + side + 24, qy + 144);
    }
    c.font = '600 19px Figtree, sans-serif'; c.fillStyle = '#ffffffa0';
    c.textAlign = 'right'; c.fillText('Neon Player', W - 64, H - 58); c.textAlign = 'left'; c.fillText(song.source, x, H - 58);
    return canvas;
  }
  // if anything goes wrong, say what, and leave it up long enough to read or screenshot
  async function share() {
    try { await makeCard(); } catch (e) {
      $('sharefail')?.remove();
      const note = make('div', '', `Share card failed: ${e.message || e}`); note.id = 'sharefail';
      $('p').append(note); setTimeout(() => note.remove(), 20000);
    }
  }
  // the song's own page, the same one "Copy link" gives
  async function songLink(name) {
    if (onYT()) return list[at]?.id ? `https://music.youtube.com/watch?v=${list[at].id}` : '';
    const x = (await desk.music('now'))?.item;
    if (!x || x.title !== name) return '';
    return (await desk.music('ctx', { act: 'info', id: x.id, kind: 'song' }))?.url || '';
  }
  async function makeCard() {
    const name = $('name').textContent;
    if (name === 'Nothing playing') return say('Play a song first.');
    say('Making your card…');
    const url = $('art').style.background.match(/url\("?([^")]+)/)?.[1] || '';
    const bigger = url.replace(/\/\d+x\d+(bb)?(?=\.\w+$)/, '/600x600bb');
    const song = { title: name, artist: $('by').textContent, source: onYT() ? 'YouTube Music' : 'Apple Music', link: await songLink(name).catch(() => '') };
    // fetched by the app itself, so the picture is allowed onto the canvas
    const data = url.startsWith('data:') ? url : url && (await desk.cover?.(bigger) || await desk.cover?.(url));
    song.img = await load(data);
    const picture = (await draw(song)).toDataURL('image/png');
    if (!await desk.copyImage(picture)) throw new Error('Windows didn’t accept the picture on the clipboard');
    say(song.link ? 'Card copied. Paste it with Ctrl+V.' : 'Card copied, but this song has no link for a QR code.');
    $('sharepeek')?.remove();
    const peek = new Image(); peek.id = 'sharepeek'; peek.src = picture; peek.alt = 'The card you copied';
    $('p').after(peek);
    const box = $('p').getBoundingClientRect();
    peek.style.left = `${Math.max(8, Math.min(innerWidth - 388, box.left + box.width / 2 - 190))}px`;
    peek.style.top = `${box.bottom + 220 < innerHeight ? box.bottom + 12 : Math.max(8, box.top - 212)}px`;
    setTimeout(() => peek.remove(), 5000);
  }
  window.shareCard = share;   // the cover's right-click menu uses it too
  const row = make('div', 'mi'), btn = make('button'); btn.type = 'button'; btn.id = 'sharebtn';
  btn.setAttribute('aria-label', 'Share card'); btn.innerHTML = svg('M12 15V4M8 8l4-4 4 4M5 13v7h14v-7');
  row.append(btn, make('span', '', 'Share card'));
  row.onclick = () => { shutMore(); share(); };
  moreMenu.append(row);
  document.head.insertAdjacentHTML('beforeend', '<style>#sharefail{padding:8px 14px;font-size:12px;color:var(--b);user-select:text}#sharepeek{position:fixed;z-index:25;width:380px;border-radius:14px;box-shadow:0 14px 40px #000b;pointer-events:none}</style>');
})();
