// "Listening to Neon Player" on your Discord profile, over the local connection Discord offers apps. No password or token.
const net = require('net'), path = require('path');
const pipe = n => process.platform === 'win32' ? `\\\\?\\pipe\\discord-ipc-${n}` : path.join(process.env.XDG_RUNTIME_DIR || '/tmp', `discord-ipc-${n}`);
const frame = (op, data) => { const body = Buffer.from(JSON.stringify(data)), head = Buffer.alloc(8); head.writeUInt32LE(op, 0); head.writeUInt32LE(body.length, 4); return Buffer.concat([head, body]); };
const short = text => String(text || '').slice(0, 128).padEnd(2, ' ');

module.exports = (appId, tell) => {
  let song = null, on = false, sock = null, ready = false, sent = '', sentAt = 0, retry = null, later = null;
  const activity = () => song && {
    type: 2, details: short(song.title), state: short(song.artist),
    ...(song.end > song.start && { timestamps: { start: song.start, end: song.end } }),
    ...(/^https:\/\//.test(song.art) && song.art.length <= 256 && { assets: { large_image: song.art, large_text: short(song.title) } })
  };
  function push() {
    clearTimeout(later);
    if (!ready) return;
    const next = activity(), key = JSON.stringify(next);
    if (key === sent) return;
    // Discord ignores apps that update too often, so skipping through songs only sends where you land
    const wait = sentAt + 4000 - Date.now();
    if (wait > 0) return void (later = setTimeout(push, wait));
    sent = key; sentAt = Date.now();
    sock.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: next }, nonce: String(sentAt) }));
  }
  function drop() {
    const old = sock;
    sock = null; ready = false; sent = '';
    clearTimeout(later); old?.destroy();
  }
  function again() {
    clearTimeout(retry);
    if (on) retry = setTimeout(() => connect(0), 15000);
  }
  function connect(n) {
    if (!on || sock) return;
    if (n > 9) { tell('Discord isn’t open.'); return again(); }
    const s = sock = net.createConnection(pipe(n));
    let buffer = Buffer.alloc(0), opened = false, why = '';
    s.on('connect', () => { opened = true; s.write(frame(0, { v: 1, client_id: appId })); });
    s.on('data', data => {
      buffer = Buffer.concat([buffer, data]);
      while (buffer.length >= 8 && buffer.length >= 8 + buffer.readUInt32LE(4)) {
        const op = buffer.readUInt32LE(0), size = buffer.readUInt32LE(4);
        let msg = {};
        try { msg = JSON.parse(buffer.subarray(8, 8 + size).toString()); } catch (e) {}
        buffer = buffer.subarray(8 + size);
        if (op === 3) s.write(frame(4, msg));
        else if (op === 2) { why = msg.message || ''; s.end(); }
        else if (msg.evt === 'READY') { ready = true; tell('Connected to Discord.'); push(); }
        else if (msg.evt === 'ERROR') tell(`Discord said: ${msg.data?.message || 'no'}`);
      }
    });
    s.on('error', () => {});
    s.on('close', () => {
      if (sock !== s) return;
      drop();
      if (!opened) return connect(n + 1);
      tell(why ? `Discord said: ${why}` : 'Lost Discord, trying again shortly.');
      again();
    });
  }
  return next => {
    on = !!next?.on;
    song = on ? next.song : null;
    if (!on) { clearTimeout(retry); drop(); return; }
    if (!appId) return tell('Needs a one-off setup: there’s no Discord app ID yet.');
    if (sock) push(); else { clearTimeout(retry); connect(0); }
  };
};
