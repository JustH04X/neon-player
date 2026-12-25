// The friend's side of Listen together: plays along on their own Spotify.
const $ = id => document.getElementById(id);
const HERE = location.origin + location.pathname.replace(/index\.html$/, '');
const API = 'https://api.spotify.com/v1';
const says = text => $('says').textContent = text;
const store = {
  get(k) { try { return localStorage.getItem(`listen.${k}`) || ''; } catch (e) { return ''; } },
  set(k, v) { try { v ? localStorage.setItem(`listen.${k}`, v) : localStorage.removeItem(`listen.${k}`); } catch (e) {} }
};
const show = id => ['nocode', 'setup', 'start', 'inroom'].forEach(s => $(s).hidden = s !== id);

// ---- signing in to Spotify (no password or secret ever touches this page) ----
const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(48)))).replace(/[+/=]/g, 'a');
async function signIn() {
  const id = $('client').value.trim();
  if (!/^[0-9a-zA-Z]{32}$/.test(id)) return says('A Client ID is 32 letters and numbers. Check you copied the whole thing.');
  const verifier = random(), state = random().slice(0, 16);
  store.set('client', id); store.set('verifier', verifier); store.set('state', state);
  const challenge = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: HERE,
    scope: 'user-read-playback-state user-modify-playback-state', code_challenge_method: 'S256', code_challenge: challenge, state });
}
async function token(fields) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: store.get('client'), ...fields }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { store.set('refresh', ''); throw new Error('Spotify didn’t accept the sign in. Connect again.'); }
  store.set('access', data.access_token); store.set('until', String(Date.now() + (data.expires_in - 60) * 1000));
  if (data.refresh_token) store.set('refresh', data.refresh_token);
}

let wait = 0;
async function api(method, path, body) {
  if (Date.now() < wait) throw new Error('Spotify asked us to slow down for a moment.');
  if (Date.now() > +store.get('until')) await token({ grant_type: 'refresh_token', refresh_token: store.get('refresh') });
  const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${store.get('access')}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body) });
  if (r.status === 429) { wait = Date.now() + (+r.headers.get('Retry-After') || 5) * 1000; throw new Error('Spotify asked us to slow down for a moment.'); }
  const data = await r.json().catch(() => null);
  if (r.ok) return data;
  if (r.status === 401) { store.set('until', '0'); throw new Error('Signing in again…'); }
  const reason = data?.error?.reason, message = data?.error?.message || '';
  const error = new Error(reason === 'PREMIUM_REQUIRED' ? 'Spotify only lets Premium accounts be controlled.'
    : r.status === 403 && /not registered|user may not/i.test(message) ? 'This Client ID belongs to a different account. Use your own, or ask its owner to add you.'
    : r.status === 404 ? 'Open Spotify and play any song for a moment, so it knows where to play.'
    : `Spotify said: ${message || r.status}`);
  error.status = r.status; error.message0 = message;
  throw error;
}
// Play, pause and seek: find a device if Spotify has gone to sleep, and shrug off "already doing that"
async function control(path, body) {
  try { await api('PUT', path, body); }
  catch (e) {
    if (e.status === 403 && /restriction/i.test(e.message0)) return;
    if (e.status !== 404) throw e;
    const device = (await api('GET', '/me/player/devices')).devices?.find(d => !d.is_restricted);
    if (!device) throw e;
    await api('PUT', `${path}${path.includes('?') ? '&' : '?'}device_id=${device.id}`, body);
  }
}

// ---- what the room asks of us ----
let last = null, lastAt = 0;
const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\(.*?\)|\[.*?\]| - .*$/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
const stale = () => { lastAt = 0; };
const adapter = {
  service: () => 'Spotify',
  async read() {
    // ask Spotify every other time and count forward in between, to stay well inside its limits
    if (Date.now() - lastAt > 2200) {
      const now = await api('GET', '/me/player?additional_types=track');
      last = now?.item && { title: now.item.name, artist: (now.item.artists || []).map(a => a.name).join(', '), playing: now.is_playing,
        pos: now.progress_ms / 1000, dur: now.item.duration_ms / 1000 };
      lastAt = Date.now();
      if (last) { $('song').firstChild.textContent = last.title; $('song').lastElementChild.textContent = last.artist; }
    }
    return last && { ...last, pos: Math.min(last.dur, last.pos + (last.playing ? (Date.now() - lastAt) / 1000 : 0)) };
  },
  async load(song, pos) {
    const lead = song.artist.split(/,|&/)[0].trim(), title = song.title.replace(/\s*[([].*?[)\]]/g, '').replace(/ - .*$/, '').trim();
    const find = async q => (await api('GET', `/search?${new URLSearchParams({ q, type: 'track', limit: 10 })}`)).tracks.items.filter(Boolean);
    const right = t => plain(t.name) === plain(song.title) && t.artists.some(a => plain(a.name).includes(plain(lead)) || plain(lead).includes(plain(a.name)));
    let found = await find(`track:${title} artist:${lead}`);
    let pick = found.find(right);
    if (!pick) { const wider = await find(`${title} ${lead}`); pick = wider.find(right) || found[0] || wider.find(t => plain(t.name) === plain(song.title)); }
    if (!pick) return false;
    await control('/me/player/play', { uris: [pick.uri], position_ms: Math.max(0, Math.round(pos * 1000)) });
    stale();
    return true;
  },
  async setPlaying(on) { await control(`/me/player/${on ? 'play' : 'pause'}`); stale(); },
  async seek(pos) { await control(`/me/player/seek?position_ms=${Math.max(0, Math.round(pos * 1000))}`); stale(); }
};

// Browsers slow down timers in hidden tabs, but not inside a worker
const clock = new Worker(URL.createObjectURL(new Blob(['let t; onmessage = e => { clearInterval(t); if (e.data) t = setInterval(() => postMessage(0), e.data); };'])));

// ---- the page ----
let room = null;
const code = (() => {
  const fromLink = Room.tidyCode(location.hash.slice(1));
  if (fromLink) store.set('room', fromLink);
  return store.get('room');
})();
async function enter() {
  show('inroom');
  says('Joining…');
  room = await Room.join({ code, host: false, name: store.get('name') || 'Spotify friend', adapter,
    every: (fn, ms) => { clock.onmessage = fn; clock.postMessage(ms); }, stop: () => clock.postMessage(0),
    onStatus: says, onPeople: list => $('who').textContent = list.length ? `Here with you: ${list.map(p => p.name + (p.host ? ' (host)' : '')).join(', ')}` : 'Nobody else is here yet.',
    onClosed: () => { room?.leave(); room = null; show('start'); says('The host closed the room.'); } });
}
$('redirect').textContent = HERE;
$('client').value = store.get('client');
$('connect').onclick = signIn;
$('name').value = store.get('name');
$('name').oninput = () => store.set('name', $('name').value.trim());
$('join').onclick = enter;
// no link to hand: the code on its own does the same job
$('usecode').onclick = () => {
  const found = Room.tidyCode($('code').value);
  if (!found) return says('That isn’t a room code. Copy the whole thing.');
  location.hash = found;
};
$('leave').onclick = () => { room?.leave(); room = null; show('start'); says('You left the room.'); };
$('forget').onclick = () => { for (const k of ['client', 'access', 'refresh', 'until']) store.set(k, ''); show('setup'); says(''); };
addEventListener('pagehide', () => room?.leave());
addEventListener('hashchange', () => location.reload());

(async () => {
  const back = new URLSearchParams(location.search);
  if (back.has('code') || back.has('error')) {
    history.replaceState(null, '', HERE);
    if (back.get('state') !== store.get('state')) says('That sign in didn’t come from this page. Try again.');
    else if (back.has('error')) says('Spotify sign in was cancelled.');
    else await token({ grant_type: 'authorization_code', code: back.get('code'), redirect_uri: HERE, code_verifier: store.get('verifier') }).catch(e => says(e.message));
  }
  if (!code) { show('nocode'); return says('Ask your friend for their room code.'); }
  show(store.get('refresh') ? 'start' : 'setup');
})();
