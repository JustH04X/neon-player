// Listen together: shared by Neon Player and the web page a friend opens.
// Only song names and timings are sent, through free public relays, locked with the room code.
window.Room = (() => {
  const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const bytes = s => new TextEncoder().encode(s);
  const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

  // ---- just enough MQTT to join one topic ----
  function relay(url, topic, onMessage, onState) {
    let ws, ping, closed = false, buffer = new Uint8Array(0), open = false;
    const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
    const text = s => { const b = bytes(s); return join([b.length >> 8, b.length & 255], b); };
    const packet = (head, body) => {
      const size = []; let n = body.length;
      do { size.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
      return join([head], size, body);
    };
    const handle = (type, body) => {
      if (type === 2) ws.send(packet(0x82, join([0, 1], text(topic), [0])));
      else if (type === 9) { open = true; onState(); }
      else if (type === 3) { const n = body[0] * 256 + body[1]; onMessage(body.slice(2 + n)); }
    };
    function start() {
      ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer'; buffer = new Uint8Array(0);
      ws.onopen = () => {
        ws.send(packet(0x10, join(text('MQTT'), [4, 2, 0, 45], text(`neon-${random(10)}`))));
        ping = setInterval(() => ws.readyState === 1 && ws.send(new Uint8Array([0xc0, 0])), 20000);
      };
      ws.onmessage = e => {
        buffer = join(buffer, new Uint8Array(e.data));
        for (;;) {
          let size = 0, factor = 1, i = 1;
          for (; i < buffer.length; i++) { size += (buffer[i] & 127) * factor; factor *= 128; if (!(buffer[i] & 128)) break; }
          if (i >= buffer.length || buffer.length < i + 1 + size) return;
          const type = buffer[0] >> 4, body = buffer.slice(i + 1, i + 1 + size);
          buffer = buffer.slice(i + 1 + size);
          handle(type, body);
        }
      };
      ws.onclose = () => { clearInterval(ping); open = false; onState(); if (!closed) setTimeout(start, 3000); };
      ws.onerror = () => {};
    }
    start();
    return {
      get open() { return open; },
      send: data => { if (open && ws.readyState === 1) ws.send(packet(0x30, join(text(topic), data))); },
      close: () => { closed = true; clearInterval(ping); ws.close(); }
    };
  }

  // ---- keeping two players in step ----
  const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\(.*?\)|\[.*?\]| - .*$/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const keyOf = x => `${plain(x.title)}|${plain(String(x.artist).split(/,|&/)[0])}`;

  // adapter: read() -> {title, artist, playing, pos, dur} or null; load(song, pos); setPlaying(on); seek(pos)
  async function join({ code, host, name, adapter, onStatus = () => {}, onPeople = () => {}, onClosed = () => {}, every = setInterval, stop = clearInterval, relays = RELAYS }) {
    const me = random(8), hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(s)));
    const key = await crypto.subtle.importKey('raw', await hash(`neon-room-key|${code}`), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const topic = `neonplayer/${[...await hash(`neon-room-topic|${code}`)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('')}`;
    let links = [], count = 0, expected = null, leader = null, following = '', busy = false, waiting = null, missing = '', settle = 0, ticks = 0, gone = false, greeted = false;
    const seen = new Set(), people = new Map(), alias = new Map(); // my copy of a song -> the name the room knows it by

    async function send(type, extra = {}) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes(JSON.stringify({ type, from: me, name, host, service: adapter.service?.() || '', id: `${me}-${count++}`, ...extra }))));
      const out = new Uint8Array(12 + data.length); out.set(iv); out.set(data, 12);
      for (const l of links) l.send(out);
    }
    const snapshot = r => r && { ...r, key: keyOf(r), at: performance.now() };
    const predicted = () => expected.pos + (expected.playing ? (performance.now() - expected.at) / 1000 : 0);
    const stateOf = r => ({ song: alias.get(keyOf(r)) || { title: r.title, artist: r.artist }, playing: r.playing, pos: r.pos, dur: r.dur });
    function publish(r, type = 'change') {
      const state = stateOf(r);
      leader = me; following = keyOf(state.song); missing = '';
      return send(type, state);
    }
    const who = () => onPeople([...people.values()].map(({ name, service, host }) => ({ name, service, host })));

    async function apply(m) {
      if (busy) { waiting = m; return; }
      // nothing to do about a song this side doesn't have (and no settling: your own picks must still get through)
      if (keyOf(m.song) === missing) return;
      busy = true;
      try {
        const want = keyOf(m.song);
        const arrived = performance.now(), position = () => m.pos + .3 + (m.playing ? (performance.now() - arrived) / 1000 : 0);
        let now = await adapter.read();
        if (want !== following && !(now && keyOf(now) === want)) {
          onStatus(`Loading ${m.song.title}…`);
          const before = now ? keyOf(now) : '';
          if (!await adapter.load(m.song, position())) {
            following = missing = want; await adapter.setPlaying(false).catch(() => {});
            onStatus(`Couldn’t find “${m.song.title}” on your side. Waiting for the next one.`); return;
          }
          // wait for it to really start before lining up the position
          for (let i = 0; i < 16; i++) {
            await new Promise(r => setTimeout(r, 500));
            now = await adapter.read();
            if (now && (keyOf(now) === want || keyOf(now) !== before) && now.playing) break;
          }
        }
        following = want; missing = '';
        if (now) {
          alias.set(keyOf(now), m.song);
          if (m.playing && Math.abs(now.pos - position()) > 2) await adapter.seek(position());
          if (!m.playing && Math.abs(now.pos - m.pos) > 2) await adapter.seek(m.pos);
          if (now.playing !== m.playing) await adapter.setPlaying(m.playing);
        }
        onStatus(`Playing together: ${m.song.title}`);
      } catch (e) { onStatus(e.message); if (!(await adapter.read().catch(() => null))?.playing) following = ''; } finally {
        settle = performance.now() + 3000;
        expected = snapshot(await adapter.read().catch(() => null)) || expected;
        busy = false;
        if (waiting) { const next = waiting; waiting = null; apply(next); }
      }
    }

    async function receive(raw) {
      let m;
      try { m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12)))); }
      catch (e) { return; }
      if (m.from === me || seen.has(m.id) || gone) return;
      seen.add(m.id); if (seen.size > 500) seen.delete(seen.values().next().value);
      if (m.type === 'close' && m.host && !host) return onClosed();
      if (m.type === 'bye' || m.type === 'close') { people.delete(m.from); if (leader === m.from) leader = null; return who(); }
      const old = people.get(m.from), fresh = !old;
      people.set(m.from, { name: String(m.name || 'Friend').slice(0, 24), service: String(m.service || '').slice(0, 20), host: !!m.host, at: performance.now() });
      if (fresh || old.service !== m.service || old.name !== m.name) who();
      // someone just arrived: say hello back, and tell them what's on
      if (fresh || m.type === 'hello') {
        send('here');
        if (leader === me || (!leader && host)) adapter.read().then(r => r && !busy && publish(r)).catch(() => {});
      }
      if (m.type === 'change') { leader = m.from; apply(m); }
      else if (m.type === 'beat') {
        if (!leader) leader = m.from;
        if (leader !== m.from || busy || performance.now() < settle || !expected) return;
        if (keyOf(m.song) !== following || m.playing !== expected.playing || (m.playing && Math.abs(predicted() - m.pos - .3) > 3.5)) apply(m);
      }
    }

    async function tick() {
      if (gone) return;
      ticks++;
      for (const [id, p] of people) if (performance.now() - p.at > 20000) { people.delete(id); if (leader === id) leader = null; who(); }
      if (ticks % 5 === 0) send('here');
      if (busy) return;
      let r;
      try { r = await adapter.read(); } catch (e) { return onStatus(e.message); }
      if (!r || busy) return;
      const now = snapshot(r);
      // just after following, ignore wobbles in position, but never a different song
      if (!expected || (performance.now() < settle && now.key === expected.key)) { expected = now; return; }
      const changed = now.key !== expected.key, nearEnd = expected.dur > 0 && predicted() > expected.dur - 6;
      if (leader && leader !== me && nearEnd && (changed || !r.playing)) {
        // the song ran out here first: wait for whoever's choosing, rather than wandering off
        if (changed && r.playing) await adapter.setPlaying(false).catch(() => {});
        expected = { ...now, playing: false };
        return;
      }
      const moved = r.playing !== expected.playing || Math.abs(r.pos - predicted()) > 4;
      expected = now;
      if (changed || moved) { await publish(r); onStatus(`Playing together: ${r.title}`); }
      else if (leader === me && ticks % 3 === 0) send('beat', stateOf(r));
    }

    let hello = () => { if (greeted || gone) return; greeted = true; send('hello'); };
    links = relays.map(url => relay(url, topic, receive, () => {
      const up = links.some(l => l.open);
      if (up) setTimeout(hello, 400);
      onStatus(up ? 'In the room.' : 'Lost the connection, trying again…');
    }));
    const timer = every(tick, 1200);
    return {
      leave(close) { if (gone) return; send(close && host ? 'close' : 'bye'); gone = true; stop(timer); setTimeout(() => links.forEach(l => l.close()), 300); },
      code
    };
  }
  const tidyCode = text => { const c = String(text || '').trim().split('#').pop().toLowerCase().replace(/[^a-z0-9]/g, ''); return c.length >= 12 && c.length <= 40 ? c : ''; };
  const showCode = code => code.toUpperCase().match(/.{1,4}/g).join('-');
  return { join, newCode: () => random(12), tidyCode, showCode };
})();
