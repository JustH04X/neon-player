// New songs and genres, worked out from what you already play.
// Songs like yours come from YouTube Music's radio; genre charts come from iTunes. Only song and artist names are sent.
window.Discover = (() => {
  const plain = s => tidy(String(s || '').replace(/\(.*?\)|\[.*?\]| - .*$/g, '')).replace(/[^\p{L}\p{N}]+/gu, '');
  const lead = a => String(a || '').split(/,|&| feat\.? | x /i)[0].replace(/ - Topic$/, '').trim();
  const keyOf = x => `${plain(x.title)}|${plain(lead(x.artist))}`;
  const load = (k, d) => { try { return JSON.parse(localStorage[k]) || d; } catch (e) { return d; } };
  let hidden = load('notForMe', []), genres = load('artistGenres', {});
  // iTunes' chart numbers, and which genres tend to sit well next to each other
  const CHARTS = { Pop: 14, 'Hip-Hop/Rap': 18, Latin: 12, Rock: 21, Alternative: 20, Dance: 17, Electronic: 7, 'R&B/Soul': 15, Reggae: 24,
    Country: 6, Jazz: 11, 'K-Pop': 51, 'Singer/Songwriter': 10, Metal: 1153, Blues: 2, Soundtrack: 16, Classical: 5, Worldwide: 19 };
  const NEAR = { Pop: ['Dance', 'R&B/Soul', 'K-Pop'], 'Hip-Hop/Rap': ['R&B/Soul', 'Latin', 'Reggae'], Latin: ['Reggae', 'Dance', 'Worldwide'],
    Rock: ['Alternative', 'Metal', 'Blues'], Alternative: ['Rock', 'Electronic', 'Singer/Songwriter'], Dance: ['Electronic', 'Pop', 'Latin'],
    Electronic: ['Dance', 'Alternative', 'Soundtrack'], 'R&B/Soul': ['Hip-Hop/Rap', 'Jazz', 'Pop'], Reggae: ['Latin', 'Worldwide', 'Hip-Hop/Rap'],
    Country: ['Singer/Songwriter', 'Rock', 'Blues'], Jazz: ['Blues', 'R&B/Soul', 'Classical'] };
  const known = () => {
    const songs = new Set(), artists = new Set();
    for (const s of [...Object.values(stats), ...myHearts]) { songs.add(keyOf(s)); artists.add(plain(lead(s.artist))); }
    return { songs, artists };
  };
  // New artists first; a new song by someone you know only fills the gaps
  function fresh(items, count, taken = new Set()) {
    const have = known(), out = [], seenArtist = new Set();
    const ok = x => !have.songs.has(keyOf(x)) && !taken.has(keyOf(x)) && !hidden.includes(keyOf(x));
    for (const x of items) {
      const a = plain(lead(x.artist));
      if (out.length < count && ok(x) && !have.artists.has(a) && !seenArtist.has(a)) { out.push(x); seenArtist.add(a); taken.add(keyOf(x)); }
    }
    for (const x of items) if (out.length < count && ok(x) && !out.includes(x)) { out.push(x); taken.add(keyOf(x)); }
    return out;
  }
  async function like(song, count = 6, taken) {
    let id = song.src === 'youtube' ? song.id : '';
    if (!id) id = (await desk.youtube(`${song.title} ${song.artist}`)).items?.[0]?.id;
    if (!id) return [];
    const r = await desk.ytradio(id);
    if (r.error) throw new Error(r.error);
    return fresh(r.items || [], count, taken);
  }
  // your heaviest recent songs, one per artist
  function seeds(count = 4) {
    const since = [...Array(30).keys()].map(daysAgo), used = new Set();
    const score = s => since.reduce((t, d) => t + (s.log?.[d]?.[0] || 0), 0) * 3 + s.secs;
    return Object.values(stats).sort((a, b) => score(b) - score(a)).filter(s => {
      const a = plain(lead(s.artist)); if (used.has(a)) return false; used.add(a); return true;
    }).slice(0, count);
  }
  let cached = null;
  async function forYou(again) {
    if (cached && !again) return cached;
    const taken = new Set(again && cached ? cached.flatMap(g => g.songs.map(keyOf)) : []);
    const from = seeds(), found = [];
    for (const seed of from) {
      const songs = await like(seed, 5, taken).catch(() => []);
      if (songs.length) found.push({ seed, songs });
    }
    if (from.length && !found.length) throw new Error('Couldn’t reach YouTube Music. Try again in a moment.');
    return cached = found;
  }
  function genreList() {
    const secs = {};
    for (const s of Object.values(stats)) { const g = genres[plain(lead(s.artist))]; if (g) secs[g] = (secs[g] || 0) + s.secs; }
    const yours = Object.keys(secs).filter(g => CHARTS[g]).sort((a, b) => secs[b] - secs[a]);
    const next = [...new Set(yours.flatMap(g => NEAR[g] || []))].filter(g => !secs[g]);
    const rest = Object.keys(CHARTS).filter(g => !secs[g] && !next.includes(g));
    return { yours, next, rest };
  }
  async function chart(genre) {
    const r = await desk.genretop(CHARTS[genre]);
    if (!r || r.error) throw new Error(r?.error || 'Couldn’t get that chart.');
    return fresh(r.items, 12);
  }
  async function play(x) {
    say(`Finding ${x.title}`);
    const match = await matchByName(x);
    if (match) { choose(match.from); await match.play(); }
    else if (x.id) playList([x], 0);
    else return say('Couldn’t find that song.');
    say(`Playing ${x.title}`);
  }
  async function love(x) {
    const match = x.id ? { song: x } : await matchByName(x);
    if (!match) return say('Couldn’t find that song.');
    setHeart(match.song, true);
    playingSong().then(s => heart(isHearted(s))).catch(() => {});
    say(`Hearted ${x.title}`);
  }
  function never(x) {
    hidden = [...hidden, keyOf(x)].slice(-500); localStorage.notForMe = JSON.stringify(hidden);
    if (cached) for (const g of cached) g.songs = g.songs.filter(s => keyOf(s) !== keyOf(x));
  }
  // learn each artist's genre slowly (iTunes only allows so many questions a minute)
  const asked = new Set();
  async function learnGenre() {
    const next = Object.values(stats).sort((a, b) => b.secs - a.secs)
      .find(s => { const a = plain(lead(s.artist)); return genres[a] === undefined && !asked.has(a); });
    if (!next) return false;
    const a = plain(lead(next.artist)); asked.add(a);
    const info = await desk.songinfo({ title: next.title, artist: next.artist }).catch(() => null);
    if (info?.genre) { genres[a] = info.genre; localStorage.artistGenres = JSON.stringify(genres); return true; }
    return false;
  }
  return { keyOf, lead, plain, like, forYou, genreList, chart, play, love, never, learnGenre, genreOf: artist => genres[plain(lead(artist))] || '' };
})();
