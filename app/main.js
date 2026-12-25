const { clipboard, ClipboardItem, nativeImage, Tray, Menu, shell, desktopCapturer, session, app, components, BrowserWindow, globalShortcut, ipcMain, screen } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');
// The folder you see holds the launcher; the app's own files live in "app"
const ROOT = path.join(__dirname, '..');
const picture = name => path.join(__dirname, 'pictures', name);
// the pages ask for files by name alone, so find which folder each is in
const asset = name => ['screens', 'music', 'effects', 'extras', 'pictures'].map(d => path.join(__dirname, d, name)).find(f => fs.existsSync(f));
const PORT = 47831; // fixed, so saved positions survive restarts
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
let win, apple, docked = false, music;

// Connect to YouTube Music once, ahead of the first search
let ytStarting;
function ytReady() {
  return ytStarting || (ytStarting = (async () => {
    let C = (await import('ytmusic-api')).default; C = C.default || C;
    const m = new C(); await m.initialize(); music = m;
  })().catch(e => { ytStarting = null; throw e; }));
}
ipcMain.handle('ytradio', async (_, id) => {
  try {
    await ytReady();
    const found = await music.getUpNexts(id);
    return { items: found.filter(s => s.videoId).slice(0, 40).map(s => ({ id: s.videoId, src: 'youtube', title: s.title || s.name,
      artist: (s.artists?.name ?? s.artists ?? s.artist?.name ?? '').toString(), art: s.thumbnail || s.thumbnails?.at(-1)?.url || '' })) };
  } catch (e) { console.log('radio', e.message); return { error: 'Couldn’t start a YouTube Music radio.' }; }
});
// Lyrics: only the song's title and artist are sent
ipcMain.handle('lyrics', async (_, song) => {
  let title = String(song.title || ''), artist = String(song.artist || '').split(/,| & /)[0].replace(/ - Topic$/, '').trim();
  // video titles often read "Artist - Song (Official Video)"
  title = title.replace(/\s*[([][^)\]]*(official|video|audio|lyric|visuali[sz]er|remaster|feat\.?|ft\.)[^)\]]*[)\]]/gi, '').replace(/\s(feat|ft)\.? .*$/i, '').trim();
  const dash = title.indexOf(' - ');
  if (dash > 0 && artist && title.slice(0, dash).toLowerCase().includes(artist.toLowerCase())) title = title.slice(dash + 3);
  title = title.replace(/ - .*remaster.*$/i, '');
  try {
    const ask = async query => {
      const r = await fetch(`https://lrclib.net/api/search?${new URLSearchParams(query)}`,
        { headers: { 'User-Agent': 'NeonPlayer/2.0' }, signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(r.status);
      return r.json();
    };
    let found = await ask({ track_name: title, artist_name: artist });
    if (!found.length) found = await ask({ q: `${title} ${artist}` });
    const gap = x => Math.abs((x.duration || 0) - (song.dur || 0));
    found.sort((a, b) => gap(a) - gap(b));
    const best = found.find(x => x.syncedLyrics && gap(x) < 12) || found.find(x => x.instrumental && gap(x) < 5) || found.find(x => x.plainLyrics);
    if (!best) return {};
    const timed = gap(best) < 12 ? best.syncedLyrics : '';
    return { synced: timed || '', plain: best.plainLyrics || '', instrumental: !!best.instrumental, off: !!timed && gap(best) > 3 };
  } catch (e) { console.log('lyrics', e.message); return { error: 'Couldn’t reach the lyrics service. Press Lyrics to try again.' }; }
});
const updates = () => require('./updater')({ appDir: ROOT, dataDir: app.getPath('userData') });
// For the blurred full screen: keep the player out of screen captures, and say which part of which screen it covers
ipcMain.handle('backdrop', async (_, on) => {
  if (!alive()) return {};
  win.setContentProtection(!!on);
  if (!on) return {};
  try {
    const box = win.getContentBounds(), display = screen.getDisplayMatching(box), d = display.bounds;
    const found = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    const source = found.find(s => s.display_id === String(display.id)) || found[0];
    return { id: source.id, crop: { x: (box.x - d.x) / d.width, y: (box.y - d.y) / d.height, w: box.width / d.width, h: box.height / d.height } };
  } catch (e) { win.setContentProtection(false); return { error: e.message }; }
});
ipcMain.handle('update-repo', () => updates().defaultRepo());
ipcMain.handle('update-check', (_, repo) => updates().check(repo));
ipcMain.handle('update-apply', (_, repo, sha) => updates().apply(repo, sha));
// What song a Spotify link points to, read from Spotify's public embed player (no account needed)
ipcMain.handle('spotify', async (_, link) => {
  try {
    let url = new URL(String(link));
    // short share links forward to the real one
    if (url.hostname === 'spotify.link') url = new URL((await fetch(url, { signal: AbortSignal.timeout(10000) })).url);
    const m = url.hostname === 'open.spotify.com' && url.pathname.match(/\/track\/([A-Za-z0-9]{10,30})/);
    if (!m) return { error: 'That isn’t a link to a single Spotify song.' };
    const r = await fetch(`https://open.spotify.com/embed/track/${m[1]}`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(r.status);
    const data = (await r.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    const song = JSON.parse(data[1]).props.pageProps.state.data.entity;
    const title = song.title || song.name, artist = song.artists?.map(a => a.name).join(', ') || song.subtitle;
    if (!title || !artist) throw new Error('no title');
    return { title, artist: artist.replace(/\u00a0/g, ' ') };
  } catch (e) { console.log('spotify', e.message); return { error: 'Couldn’t read that Spotify link.' }; }
});
ipcMain.handle('ytplaylist', async (_, id) => {
  try {
    await ytReady();
    const found = await music.getPlaylistVideos(id);
    return { items: found.filter(s => s.videoId).slice(0, 200).map(s => ({ id: s.videoId, src: 'youtube', title: s.name,
      artist: s.artist?.name || '', art: s.thumbnails?.at(-1)?.url || '' })) };
  } catch (e) { console.log('playlist', e.message); return { error: 'Couldn’t read that playlist. It needs to be public or unlisted.' }; }
});
ipcMain.handle('youtube', async (_, q) => {
  try {
    await ytReady();
    // Songs only: YouTube Music's audio releases, not ordinary YouTube uploads
    const items = (await music.searchSongs(q)).slice(0, 24).filter(s => s.videoId).map(s => ({ id: s.videoId, src: 'youtube',
      title: s.name, artist: s.artist?.name || '', art: s.thumbnails?.at(-1)?.url || '' }));
    return { items: items.filter((s, i) => items.findIndex(o => o.id === s.id) === i) };
  } catch (e) { console.log('youtube', e.message); return { error: 'YouTube Music search failed. Check the black window.' }; }
});
if (!app.requestSingleInstanceLock()) app.quit();
// Opening it again while it's running just brings the player back
app.on('second-instance', () => reopen());

// Runs inside Apple's web player, where you are signed in
async function page(cmd, arg) {
  const k = window.MusicKit && MusicKit.getInstance();
  if (!k) return { error: 'Apple Music is still loading.' };
  if (cmd === 'state') {
    const n = k.nowPlayingItem, art = n && (n.artworkURL || n.attributes?.artwork?.url);
    return { title: n && n.title, artist: n && n.artistName, playing: k.isPlaying, pos: k.currentPlaybackTime,
      dur: k.currentPlaybackDuration, shuffle: k.shuffleMode, repeat: k.repeatMode, art: art && art.replace('{w}', 200).replace('{h}', 200) };
  }
  if (cmd === 'pause') return void await k.pause();
  if (cmd === 'toggle') return void await (k.isPlaying ? k.pause() : k.play());
  if (cmd === 'next' || cmd === 'prev') {
    // dip the volume first so a manual skip doesn't cut hard
    if (window.__unts?.on) { window.__unts.dip = Date.now() + 500; await new Promise(done => setTimeout(done, 350)); }
    return void await (cmd === 'next' ? k.skipToNextItem() : k.skipToPreviousItem());
  }
  if (cmd === 'mix') {
    const u = window.__unts || (window.__unts = {});
    Object.assign(u, arg);
    u.timer = u.timer || setInterval(() => {
      const d = k.currentPlaybackDuration, t = k.currentPlaybackTime;
      let level = u.on && d > 10 ? Math.max(.05, Math.min(1, (d - t) / 3, .15 + t / 2.5)) : 1;
      if (u.dip > Date.now()) level = 0;
      k.volume = Math.max(0, Math.min(1, k.volume + (u.vol * level - k.volume) * .3));
    }, 100);
    return;
  }
  if (cmd === 'seek') return void await k.seekToTime(arg * k.currentPlaybackDuration);
  if (cmd === 'volume') { if (window.__unts) window.__unts.vol = arg; return void (k.volume = arg); }
  if (cmd === 'shuffle') return (k.shuffleMode = k.shuffleMode ? 0 : 1);
  if (cmd === 'repeat') return (k.repeatMode = { 0: 2, 2: 1, 1: 0 }[k.repeatMode]);
  if (cmd === 'play') {
    const { shuffle, ...queue } = arg;
    try {
      await k.stop(); if (shuffle !== undefined) k.shuffleMode = shuffle ? 1 : 0;
      await k.setQueue(queue); await k.play(); return {};
    } catch (e) { return { error: `Couldn’t play: ${e.errorCode || e.name} ${e.description || e.message}` }; }
  }
  if (!k.isAuthorized && cmd !== 'search') return { error: 'Click “Sign in” and log in to Apple Music.' };
  const map = x => ({ id: x.id,
    // A library song with no Apple Music catalogue id is one you added yourself
    local: x.type === 'library-songs' && !x.attributes.playParams?.catalogId, title: x.attributes.name, artist: x.attributes.artistName || '',
    art: x.attributes.artwork?.url.replace('{w}', 120).replace('{h}', 120) || '', album: x.attributes.albumName });
  if (cmd === 'append') { try { await k.playLater({ songs: arg }); return {}; } catch (e) { return { error: e.message }; } }
  if (cmd === 'makelist') {
    try {
      const r = await fetch('https://amp-api.music.apple.com/v1/me/library/playlists', { method: 'POST',
        headers: { Authorization: `Bearer ${k.developerToken}`, 'Music-User-Token': k.musicUserToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ attributes: { name: arg.name }, relationships: { tracks: { data: arg.ids.map(id => ({ id, type: /^i\./.test(id) ? 'library-songs' : 'songs' })) } } }) });
      if (!r.ok) throw new Error(`Apple said no (${r.status})`);
      return {};
    } catch (e) { return { error: `Couldn’t make the playlist: ${e.message}` }; }
  }
  // Songs like this one: its station first, then artists similar to whoever made it
  if (cmd === 'similar') {
    const sf = 'v1/catalog/{{storefrontId}}';
    try {
      const id = /^i\./.test(arg) ? (await k.api.music(`v1/me/library/songs/${arg}/catalog`)).data.data[0].id : arg;
      try {
        const station = (await k.api.music(`${sf}/songs/${id}/station`)).data.data[0].id;
        const r = await fetch(`https://amp-api.music.apple.com/v1/me/stations/next-tracks/${station}?limit=10`, { method: 'POST',
          headers: { Authorization: `Bearer ${k.developerToken}`, 'Music-User-Token': k.musicUserToken } });
        const items = (await r.json()).data.filter(x => x.type === 'songs').map(map);
        if (items.length) return { items };
      } catch (e) {}
      const artist = (await k.api.music(`${sf}/songs/${id}`, { include: 'artists' })).data.data[0].relationships.artists.data[0].id;
      const view = async (a, name) => (await k.api.music(`${sf}/artists/${a}/view/${name}`, { limit: 6 })).data.data || [];
      const near = (await view(artist, 'similar-artists')).slice(0, 3);
      const tops = await Promise.all([artist, ...near.map(a => a.id)].map(a => view(a, 'top-songs').catch(() => [])));
      return { items: tops.flat().map(map) };
    } catch (e) { return { items: [] }; }
  }
  if (cmd === 'now') return { item: k.nowPlayingItem ? map(k.nowPlayingItem) : null };
  if (cmd === 'ctx') {
    const { act, id, kind } = arg, sf = 'v1/catalog/{{storefrontId}}';
    const mineId = /^[ilp]\./.test(id), type = (mineId ? 'library-' : '') + kind + 's';
    // Changes go to the same service the web player itself uses, signed in as you
    const write = async (method, path, body) => {
      const r = await fetch(`https://amp-api.music.apple.com/v1/me/${path}`, { method, body: body && JSON.stringify(body),
        headers: { Authorization: `Bearer ${k.developerToken}`, 'Music-User-Token': k.musicUserToken, 'Content-Type': 'application/json' } });
      if (!r.ok) throw new Error(`Apple said no (${r.status})`);
    };
    const catalogId = async () => mineId ? (await k.api.music(`v1/me/library/${kind}s/${id}/catalog`)).data.data[0].id : id;
    try {
      if (act === 'queue') await k[arg.next ? 'playNext' : 'playLater']({ [kind]: id });
      else if (act === 'remove') await k.queue.remove(k.queue.position + 1 + arg.index);
      else if (act === 'playlists') {
        const items = [];
        for (let offset = 0; offset < 500; offset += 100) {
          const r = await k.api.music('v1/me/library/playlists', { limit: 100, offset });
          items.push(...r.data.data.filter(p => p.attributes.canEdit).map(p => ({ id: p.id, title: p.attributes.name })));
          if (!r.data.next) break;
        }
        return { items };
      }
      else if (act === 'add') await write('POST', `library/playlists/${arg.playlist}/tracks`, { data: [{ id, type }] });
      else if (act === 'new') await write('POST', 'library/playlists', { attributes: { name: arg.name }, relationships: { tracks: { data: [{ id, type }] } } });
      else if (act === 'rate') await write('PUT', `ratings/${type}/${id}`, { type: 'rating', attributes: { value: arg.value } });
      else if (act === 'library') { if (!mineId) await write('POST', `library?ids[${kind}s]=${id}`); }
      else if (act === 'station') {
        const r = await k.api.music(`${sf}/${kind}s/${await catalogId()}/station`);
        await k.setQueue({ station: r.data.data[0].id }); await k.play();
      }
      else if (act === 'info') {
        const r = await k.api.music(`${sf}/${kind}s/${await catalogId()}`, kind === 'artist' ? {} : { include: kind === 'song' ? 'artists,albums' : 'artists' });
        const x = r.data.data[0], first = name => x.relationships?.[name]?.data?.[0];
        const named = o => o && { id: o.id, title: o.attributes?.name || '' };
        return { url: x.attributes.url, artist: named(first('artists')), album: named(first('albums')) };
      }
      return {};
    } catch (e) { return { error: `Couldn’t do that: ${e.errorCode || e.message}` }; }
  }
  if (cmd === 'search') {
    const r = await k.api.music('v1/catalog/{{storefrontId}}/search', { term: arg, types: 'songs,albums,playlists', limit: 12 });
    const of = kind => (r.data.results[kind + 's']?.data || []).map(x => ({ ...map(x), kind }));
    return { items: [...of('song'), ...of('album'), ...of('playlist')] };
  }
  if (cmd === 'lookup') {
    const r = await k.api.music(`v1/catalog/{{storefrontId}}/${arg.kind}s/${arg.id}`);
    return { items: r.data.data.map(x => ({ ...map(x), kind: arg.kind })) };
  }
  if (cmd === 'playNext' || cmd === 'playLater') {
    try { await k[cmd]({ song: arg }); return {}; } catch (e) { return { error: 'Couldn’t add that song to the queue.' }; }
  }
  if (cmd === 'queue') {
    const from = k.queue.position + 1;
    const at_ = i => (x, n) => ({ ...map(x), index: i + n }), back = Math.max(0, from - 3);
    return { items: k.queue.items.slice(from, from + 30).map(at_(from)), before: k.queue.items.slice(back, Math.max(0, from - 1)).map(at_(back)) };
  }
  if (cmd === 'reorder') {
    // MusicKit can't move a song, so the stretch up to it is taken out and put back in the new order
    const base = k.queue.position + 1, coming = k.queue.items.slice(base);
    const from = coming[arg.from]?.id === arg.id ? arg.from : coming.findIndex(x => x.id === arg.id);
    if (from < 0 || arg.to >= coming.length) return { error: 'The queue changed. Try again.' };
    const last = Math.max(from, arg.to), ids = coming.slice(0, last + 1).map(x => x.id);
    ids.splice(arg.to, 0, ...ids.splice(from, 1));
    let removed = 0;
    try {
      for (let i = last; i >= 0; i--, removed++) await k.queue.remove(base + i);
      await k.playNext({ songs: ids });
    } catch (e) {
      if (removed) await k.playNext({ songs: coming.slice(last + 1 - removed, last + 1).map(x => x.id) }).catch(() => {});
      return { error: 'Apple Music wouldn’t move that song.' };
    }
    return {};
  }
  if (cmd === 'jump') return void await k.changeToMediaAtIndex(arg);
  if (cmd === 'peek') {
    const n = k.nowPlayingItem, items = k.queue.items;
    if (!n || !k.isPlaying || k.repeatMode === 1) return {};
    const after = items[k.queue.position + 1] || (k.repeatMode === 2 ? items[0] : null);
    return { id: n.id, left: k.currentPlaybackDuration - k.currentPlaybackTime, next: after ? map(after) : null };
  }
  if (cmd === 'snapshot') {
    const n = k.nowPlayingItem;
    if (!n) return {};
    const from = Math.max(0, k.queue.position - 10);
    return { playing: k.isPlaying, ids: k.queue.items.slice(from, from + 100).map(x => x.id), index: k.queue.position - from,
      pos: k.currentPlaybackTime, title: n.title, artist: n.artistName, art: map(n).art };
  }
  if (cmd === 'resume') {
    try {
      await k.setQueue({ songs: arg.ids, startWith: arg.index }); await k.play();
      await k.seekToTime(arg.pos); return {};
    } catch (e) { return { error: `Couldn’t resume: ${e.errorCode || e.name}` }; }
  }
  if (cmd === 'artists') {
    const r = await k.api.music('v1/catalog/{{storefrontId}}/search', { term: arg, types: 'artists', limit: 8 });
    return { items: (r.data.results.artists?.data || []).map(x => ({ ...map(x), artist: '', kind: 'artist' })) };
  }
  if (cmd === 'artist') {
    const view = async name => ((await k.api.music(`v1/catalog/{{storefrontId}}/artists/${arg}/view/${name}`, { limit: 25 })).data.data || []).map(map);
    const [songs, albums] = await Promise.all([view('top-songs'), view('full-albums')]);
    return { songs, albums };
  }
  if (cmd === 'radio') {
    const n = k.nowPlayingItem;
    if (!n) return { error: 'Play a song first.' };
    try {
      const id = n.playParams?.catalogId || n.id;
      const r = await k.api.music(`v1/catalog/{{storefrontId}}/songs/${id}/station`);
      await k.setQueue({ station: r.data.data[0].id }); await k.play(); return {};
    } catch (e) { return { error: 'No radio available for this song.' }; }
  }
  if (cmd === 'loved' || cmd === 'love') {
    const n = k.nowPlayingItem;
    if (!n || !k.isAuthorized) return { error: 'Play a song while signed in first.' };
    const id = n.playParams?.catalogId || n.id;
    // a song with only a library id is already yours
    if (/^i\./.test(id)) return { loved: true };
    try {
      if (cmd === 'loved') {
        const r = await k.api.music(`v1/catalog/{{storefrontId}}/songs/${id}`, { relate: 'library' });
        return { loved: !!r.data.data[0]?.relationships?.library?.data?.length };
      }
      const r = await fetch(`https://amp-api.music.apple.com/v1/me/library?ids[songs]=${id}`, { method: 'POST',
        headers: { Authorization: `Bearer ${k.developerToken}`, 'Music-User-Token': k.musicUserToken } });
      if (!r.ok) throw new Error(r.status);
      return {};
    } catch (e) { return { error: 'Couldn’t save that song to your library.' }; }
  }
  if (cmd === 'recent') {
    const r = await k.api.music('v1/me/recent/played/tracks', { limit: 30 });
    const songs = r.data.data.map(map);
    return { items: songs.filter((s, i) => songs.findIndex(o => o.id === s.id) === i) };
  }
  // Library ids start with "p." or "l."; anything else is from the Apple Music catalogue
  const base = arg && /^[pl]\./.test(arg.id) ? 'v1/me/library' : 'v1/catalog/{{storefrontId}}';
  const path = cmd === 'tracks' ? `${base}/${arg.kind}s/${arg.id}/tracks` : `v1/me/library/${cmd}`;
  // Songs carry no date of their own, so "Newest" goes by when each one's album was added
  if (cmd === 'albumdates') {
    const items = [];
    try {
      for (let offset = 0; offset < 5000; offset += 100) {
        const r = await k.api.music('v1/me/library/albums', { limit: 100, offset });
        items.push(...r.data.data.map(x => ({ album: x.attributes.name, artist: x.attributes.artistName || '', added: x.attributes.dateAdded || '' })));
        if (!r.data.next) break;
      }
    } catch (e) { return { error: `Apple wouldn’t give the dates (${e.errorCode || e.message})` }; }
    return { items };
  }
  // one page at a time, so the first covers can show straight away
  if (typeof arg?.offset === 'number') {
    const r = await k.api.music(path, { limit: 30, offset: arg.offset });
    return { items: r.data.data.map(map), next: r.data.next ? arg.offset + r.data.data.length : null };
  }
  const items = [];
  for (let offset = 0; offset < (arg?.all ? 5000 : 1000); offset += 100) {
    const r = await k.api.music(path, { limit: 100, offset });
    items.push(...r.data.data.map(map));
    if (!r.data.next) break;
  }
  return { items };
}
ipcMain.handle('music', async (_, cmd, arg) => {
  try {
    const result = await apple.webContents.executeJavaScript(`(${page})(${JSON.stringify(cmd)}, ${JSON.stringify(arg ?? null)})`, true);
    if (result?.error && cmd !== 'state') console.log(cmd, result.error);
    return result;
  } catch (e) { console.log(cmd, e.message); return { error: 'Apple Music didn’t respond. Try again.' }; }
});
// Start with Windows: a shortcut in your Startup folder, doing what the desktop shortcut does
ipcMain.handle('startup', (_, on) => {
  const fs = require('fs'), path = require('path');
  const link = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Neon Player.lnk');
  const old = path.join(path.dirname(link), 'unts.lnk');
  try {
    if (fs.existsSync(old)) fs.renameSync(old, link);
    if (typeof on === 'boolean') {
      // tidy up the entry the first version of this setting may have left behind
      app.setLoginItemSettings({ name: 'unts', openAtLogin: false });
      if (on) shell.writeShortcutLink(link, fs.existsSync(link) ? 'replace' : 'create', { target: process.execPath,
        args: `"${app.getAppPath()}"`, cwd: app.getAppPath(), icon: picture('unts.ico'), iconIndex: 0 });
      else if (fs.existsSync(link)) fs.unlinkSync(link);
    } else if (fs.existsSync(link)) shell.writeShortcutLink(link, 'update', { icon: picture('unts.ico'), iconIndex: 0 });
  } catch (e) { console.log('startup', e.message); }
  return fs.existsSync(link);
});
ipcMain.on('reload', () => apple.loadURL('https://music.apple.com/'));
ipcMain.handle('keys', (_, binds) => {
  globalShortcut.unregisterAll();
  return Object.entries(binds).filter(([action, keys]) => {
    try { return keys && !globalShortcut.register(keys, () => {
      win.webContents.send('action', action);
    }); }
    catch (e) { return true; }
  }).map(([action]) => action);
});
ipcMain.handle('cursor', () => {
  const p = screen.getCursorScreenPoint(), b = win.getContentBounds();
  return { x: p.x - b.x, y: p.y - b.y };
});
// YouTube Music plays on its own site in a second hidden window
let ytWin;
function ytPage(cmd, arg) {
  const v = document.querySelector('video'), p = document.getElementById('movie_player');
  if (!v || !p) return {};
  if (cmd === 'pause') return void v.pause();
  if (cmd === 'play') return void v.play();
  if (cmd === 'seek') return void (v.currentTime = arg);
  const ad = p.classList.contains('ad-showing'), now = p.getVideoData?.().video_id;
  const u = window.__unts || (window.__unts = {});
  u.vol = arg.volume; u.on = arg.fade;
  u.timer = u.timer || setInterval(() => {
    const m = document.querySelector('video');
    if (!m) return;
    const level = u.on && m.duration > 10 ? Math.max(.05, Math.min(1, (m.duration - m.currentTime) / 3, .15 + m.currentTime / 2.5)) : 1;
    m.volume = Math.max(0, Math.min(1, m.volume + (u.vol * level - m.volume) * .3));
  }, 100);
  const ended = !ad && now === arg.id && v.duration > 0 && v.duration - v.currentTime < 1.2;
  if (ended) v.pause();
  return { ready: v.readyState > 2 && (ad || now === arg.id), other: !ad && !!now && now !== arg.id,
    playing: !v.paused, pos: v.currentTime, dur: v.duration || 0, ended };
}
ipcMain.handle('ytm', async (_, cmd, arg) => {
  if (cmd === 'stop') { ytWin?.destroy(); ytWin = null; return {}; }
  if (cmd === 'load') {
    if (!ytWin) {
      ytWin = new BrowserWindow({ width: 1000, height: 700, show: false,
        webPreferences: { partition: 'persist:ytm', backgroundThrottling: false, spellcheck: false } });
      ytWin.on('close', e => { e.preventDefault(); ytWin.hide(); win.setAlwaysOnTop(!docked, 'screen-saver'); });
      // YouTube Music asks "leave this page?" mid-song, which silently cancels the next load
      ytWin.webContents.on('will-prevent-unload', e => e.preventDefault());
      ytWin.webContents.session.webRequest.onBeforeRequest((d, done) =>
        done({ cancel: d.resourceType === 'image' && !ytWin?.isVisible() }));
    }
    await ytWin.loadURL(`https://music.youtube.com/watch?v=${encodeURIComponent(arg)}`).catch(e => console.log('ytm', e.message));
    // First visit: Google's cookie question needs a click from you
    if (ytWin && /consent\.|accounts\.google/.test(ytWin.webContents.getURL())) { win.setAlwaysOnTop(false); ytWin.show(); }
    return {};
  }
  if (!ytWin) return {};
  if (/consent\.|accounts\.google/.test(ytWin.webContents.getURL())) return { consent: true };
  try {
    return await ytWin.webContents.executeJavaScript(`(${ytPage})(${JSON.stringify(cmd)}, ${JSON.stringify(arg ?? null)})`, true) || {};
  } catch (e) { return {}; }
});
ipcMain.handle('ytlink', async (_, id) => {
  let info = {};
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`);
    if (res.ok) info = await res.json();
  } catch (e) { console.log('link', e.message); }
  return { id, src: 'youtube', title: info.title || 'YouTube link', artist: (info.author_name || '').replace(/ - Topic$/, ''),
    art: info.thumbnail_url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
});
// Back from the tray without taking the focus from your game
// While quitting or restarting, the player can still send messages to a window that's already gone
const alive = () => !!win && !win.isDestroyed();
function wake() {
  if (!alive()) return;
  if (win.isMinimized() || !win.isVisible()) {
    win.showInactive();
    win.setIgnoreMouseEvents(true, { forward: true });
  }
  win.setSkipTaskbar(false);
  win.setAlwaysOnTop(!docked, 'screen-saver');
  win.moveTop();
}
ipcMain.on('away', (_, on) => { if (alive()) on ? win.setSkipTaskbar(true) : wake(); });
// Take the mouse from a game while the player is open, and hand it back afterwards
ipcMain.on('grab', (_, on) => {
  if (!alive()) return;
  if (on) {
    wake();
    win.setIgnoreMouseEvents(false);
    app.focus({ steal: true }); win.moveTop(); win.focus();
  } else {
    win.setIgnoreMouseEvents(true, { forward: true });
    if (win.isFocused()) win.blur();
  }
});
// Full screen view covers the whole monitor, taskbar included. Windows likes to lift the taskbar back up, so keep putting ourselves on top.
let covering = null;
ipcMain.on('fullscreen', (_, on) => {
  clearInterval(covering); covering = null;
  if (!alive()) return;
  if (!on) return win.setAlwaysOnTop(!docked, 'screen-saver');
  const { bounds } = screen.getDisplayMatching(win.getBounds());
  // Windows can trim a window to the space above the taskbar, so ask for the whole screen again
  win.setResizable(true); win.setBounds(bounds); win.setResizable(false);
  const lift = () => { if (alive()) { win.setAlwaysOnTop(true, 'screen-saver', 1); win.moveTop(); } };
  lift();
  covering = setInterval(lift, 500);
});
// What kind of song is this, and from when? Asked of Apple's public song search, so the panda can dress for it.
ipcMain.handle('songinfo', async (_, what) => {
  try {
    const plain = x => String(x || '').toLowerCase().replace(/\(.*?\)|\[.*?\]| - topic$/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const title = plain(what?.title), artist = plain(String(what?.artist || '').split(/,|&| feat| x /i)[0]);
    if (!title) return null;
    const r = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=15&term=${encodeURIComponent(`${title} ${artist}`)}`, { signal: AbortSignal.timeout(6000) });
    const same = ((await r.json()).results || []).filter(x => plain(x.trackName) === title && (plain(x.artistName).includes(artist) || artist.includes(plain(x.artistName))));
    if (!same.length) return null;
    // compilations and remasters carry later dates, so the earliest one is the song's own
    const year = Math.min(...same.map(x => new Date(x.releaseDate).getFullYear()).filter(Boolean));
    return { genre: same[0].primaryGenreName || '', year };
  } catch (e) { return null; }
});
// What's big in one genre, from the iTunes chart
ipcMain.handle('genretop', async (_, id) => {
  if (!Number.isInteger(id)) return { error: 'No such genre.' };
  try {
    const r = await fetch(`https://itunes.apple.com/gb/rss/topsongs/limit=40/genre=${id}/json`, { signal: AbortSignal.timeout(8000) });
    const entries = [].concat((await r.json()).feed?.entry || []);
    return { items: entries.map(x => ({ title: x['im:name']?.label || '', artist: x['im:artist']?.label || '', art: x['im:image']?.at(-1)?.label || '' })).filter(x => x.title) };
  } catch (e) { console.log('genre', e.message); return { error: 'Couldn’t reach the charts. Try again.' }; }
});
// The visualiser needs a "user gesture" to start listening, so it is started from here
let hear = { mode: 'music', youtube: false };
ipcMain.on('listen', (_, what) => { if (!alive()) return; hear = what; win.webContents.executeJavaScript('startListening()', true); });
// Lower-when-others-talk: a small Windows helper reads Discord's and TeamSpeak's volume meters
let meter;
function stopMeter() { if (meter) { const m = meter; meter = null; m.kill(); } }
ipcMain.on('talk', (_, on) => {
  stopMeter();
  if (!on || !alive()) return;
  const file = path.join(__dirname, 'meter.cs').replace(/'/g, "''");
  const child = meter = require('child_process').spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
    `$ErrorActionPreference = 'Stop'; Add-Type -Path '${file}'; [Meter]::Run(${process.pid})`], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const tell = line => { if (meter === child && alive()) win.webContents.send('voice', line); };
  let rest = '', problem = '';
  child.stdout.on('data', data => { const lines = (rest + data).split(/\r?\n/); rest = lines.pop(); if (lines.length) tell(lines[lines.length - 1]); });
  child.stderr.on('data', data => problem = (problem + data).slice(-2000));
  child.on('error', e => { console.log('voice', e.message); tell('!Couldn’t start the voice check on this PC.'); });
  child.on('exit', () => { if (meter !== child) return; console.log('voice', problem); tell('!The voice check stopped. Turn it off and on again.'); meter = null; });
});
// The share card: fetch the cover for it, and put the finished picture on the clipboard
ipcMain.handle('cover', async (_, url) => {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/(^|\.)(mzstatic\.com|ytimg\.com|googleusercontent\.com|ggpht\.com)$/.test(u.hostname)) return '';
    const r = await fetch(u), type = r.headers.get('content-type') || '';
    return r.ok && type.startsWith('image/') ? `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}` : '';
  } catch (e) { return ''; }
});
ipcMain.handle('copyimage', async (_, data) => {
  const picture = nativeImage.createFromDataURL(String(data));
  if (picture.isEmpty()) return false;
  // Electron 44 replaced writeImage with this
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(picture.toPNG())], { type: 'image/png' }) })]);
  return true;
});
let presence;
ipcMain.on('presence', (_, what) => {
  if (!alive()) return;
  presence = presence || require('./presence')(require('../package.json').discordAppId || '', text => { if (alive()) win.webContents.send('presence', text); });
  presence(what);
});
let signingIn;
ipcMain.on('signin', async () => {
  if (!alive()) return;
  win.setAlwaysOnTop(false); apple.show();
  clearInterval(signingIn);
  const signedIn = () => apple.webContents.executeJavaScript('!!(window.MusicKit && MusicKit.getInstance()?.isAuthorized)').catch(() => false);
  if (await signedIn()) return;
  // close Apple's page by itself once they're in
  signingIn = setInterval(async () => {
    if (!apple.isVisible()) return clearInterval(signingIn);
    if (!await signedIn()) return;
    clearInterval(signingIn);
    apple.hide(); win.setAlwaysOnTop(!docked, 'screen-saver'); win.webContents.send('action', 'signedin');
  }, 1500);
});
ipcMain.on('through', (_, on) => { if (alive()) win.setIgnoreMouseEvents(on, { forward: true }); });
// Stop listening before the windows go, and take the tray icon with us
function leave() {
  stopMeter();
  for (const channel of ['away', 'grab', 'listen', 'signin', 'talk', 'presence', 'through', 'reload', 'quit', 'restart']) ipcMain.removeAllListeners(channel);
  globalShortcut.unregisterAll();
  tray?.destroy();
  app.exit();
}
ipcMain.on('quit', () => leave());
// Apply updated files: save what's in memory, then start again so every file is read fresh
function restart() {
  for (const name of ['', 'persist:apple', 'persist:ytm']) {
    const s = name ? session.fromPartition(name) : session.defaultSession;
    s.flushStorageData(); s.cookies.flushStore().catch(() => {});
  }
  setTimeout(() => { app.relaunch(); leave(); }, 600);
}
ipcMain.on('restart', restart);
ipcMain.handle('dock', () => {
  docked = !docked;
  win.setAlwaysOnTop(!docked, 'screen-saver');
  return docked;
});

let tray;
function reopen() {
  if (!alive()) return;
  win.show(); win.setSkipTaskbar(false); win.setAlwaysOnTop(!docked, 'screen-saver');
  win.webContents.executeJavaScript('show(true)');
}
// Clear away the copies left at the top from before the files moved into folders
function tidyOldFiles() {
  const old = ['main.js', 'preload.js', 'updater.js', 'presence.js', 'meter.cs', 'player.html', 'splash.html', 'launcher.cs', 'make-exe.bat',
    'unts.ico', 'unts.png', 'download', ...[1, 2, 3, 4, 5, 6].map(n => `tour${n}.png`),
    ...'desktop ui settings tidy bar hub move full backdrop lyrics tour menu queue home youtube dj journal together room-core talk discord wave fx drops pet extras handy share qr'.split(' ').map(n => `${n}.js`)];
  for (const name of old) try { fs.rmSync(path.join(ROOT, name), { force: true }); } catch (e) { console.log('tidy', name, e.message); }
}
app.whenReady().then(async () => {
  tidyOldFiles();
  setTimeout(() => ytReady().catch(e => console.log('youtube', e.message)), 10000);
  app.setAppUserModelId('unts');
  // Loading screen while the playback component and Apple Music start up
  const started = Date.now(), pause = ms => new Promise(done => setTimeout(done, ms));
  const splash = new BrowserWindow({ width: 260, height: 260, frame: false, transparent: true, resizable: false,
    hasShadow: false, alwaysOnTop: true, skipTaskbar: true, icon: picture('unts.ico') });
  splash.loadFile(asset('splash.html'));
  await components.whenReady();
  // Don't load pictures into Apple's page while nobody can see it
  session.fromPartition('persist:apple').webRequest.onBeforeRequest((d, done) =>
    done({ cancel: d.resourceType === 'image' && !(apple && apple.isVisible()) }));
  // Rough memory total, printed in the black window once a minute
  setInterval(() => console.log('Memory (MB):',
    Math.round(app.getAppMetrics().reduce((sum, p) => sum + p.memory.workingSetSize, 0) / 1024)), 60000);
  apple = new BrowserWindow({ width: 1100, height: 750, show: false,
    webPreferences: { partition: 'persist:apple', spellcheck: false, backgroundThrottling: false } });
  apple.on('close', e => { e.preventDefault(); apple.hide(); win.setAlwaysOnTop(!docked, 'screen-saver'); });
  apple.loadURL('https://music.apple.com/');
  http.createServer((req, res) => {
    const wanted = ['/desktop.js', '/ui.js', '/youtube.js', '/home.js', '/queue.js', '/extras.js', '/menu.js', '/dj.js', '/lyrics.js', '/full.js', '/settings.js', '/backdrop.js', '/bar.js', '/journal.js', '/hub.js', '/tour.js', '/talk.js', '/discord.js', '/qr.js', '/share.js', '/handy.js', '/wave.js', '/move.js', '/fx.js', '/pet.js', '/tidy.js', '/compact.js', '/discover.js', '/starmap.js', '/room-core.js', '/together.js', '/drops.js', '/tour1.png', '/tour2.png', '/tour3.png', '/tour4.png', '/tour5.png', '/tour6.png'].includes(req.url) ? req.url.slice(1) : 'player.html';
    res.setHeader('Content-Type', wanted.endsWith('js') ? 'text/javascript' : wanted.endsWith('png') ? 'image/png' : 'text/html; charset=utf-8');
    fs.createReadStream(asset(wanted)).pipe(res);
  }).listen(PORT, '127.0.0.1', () => {
    win = new BrowserWindow({ ...screen.getPrimaryDisplay().bounds, transparent: true, frame: false, show: false, icon: picture('unts.ico'),
      resizable: false, hasShadow: false, skipTaskbar: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), spellcheck: false, backgroundThrottling: false } });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setIgnoreMouseEvents(true, { forward: true });
    win.on('closed', () => app.exit());
    // Closing only tucks it into the tray. Holding the power button is what quits (app.exit skips this).
    win.on('close', e => { e.preventDefault(); win.webContents.executeJavaScript('show(false)'); win.setSkipTaskbar(true); });
    // Minimising would swallow the pop-ups, so it tucks away the same way instead
    win.on('minimize', () => { win.showInactive(); win.webContents.executeJavaScript('show(false)'); win.setSkipTaskbar(true); });
    tray = new Tray(picture('unts.ico'));
    tray.setToolTip('Neon Player');
    const send = action => () => win.webContents.send('action', action);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open Neon Player', click: reopen },
      { type: 'separator' },
      { label: 'Play / Pause', click: send('toggle') },
      { label: 'Next song', click: send('next') },
      { label: 'Previous song', click: send('prev') },
      { label: 'Volume up', click: send('volup') },
      { label: 'Volume down', click: send('voldown') },
      { type: 'separator' },
      { label: 'Game mode on / off', click: send('game') },
      { type: 'separator' },
      { label: 'Restart to apply update', click: () => restart() },
      { label: 'Quit Neon Player', click: () => leave() }]));
    tray.on('click', reopen);
    win.webContents.once('did-finish-load', async () => {
      await pause(Math.max(0, 1600 - (Date.now() - started)));
      await splash.webContents.executeJavaScript("document.body.classList.add('bye')");
      await pause(350);
      win.show(); splash.destroy();
      win.webContents.executeJavaScript('intro()');
    });
    session.defaultSession.setDisplayMediaRequestHandler((_, done) => {
      if (hear.mode === 'pc') return desktopCapturer.getSources({ types: ['screen'] }).then(found => done({ video: found[0], audio: 'loopback' }));
      // only the window that is playing the music; local echo keeps it audible
      const from = (hear.youtube ? ytWin : apple)?.webContents.mainFrame;
      done(from ? { video: from, audio: from, enableLocalEcho: true } : {});
    });
    win.loadURL(`http://127.0.0.1:${PORT}/`);
  });
});
app.on('window-all-closed', () => app.quit());
