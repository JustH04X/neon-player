// Shortcut pop-up, song radio, listening stats, visualiser and game mode

// ---- Shortcut pop-up: the top-right card says what your shortcut just did ----
let flashing;
function flash(label) {
  if (want) return;
  endAnnouncement();
  const text = $('toast').querySelector('.nt');
  text.querySelector('small').textContent = label;
  text.querySelector('b').textContent = $('name').textContent;
  text.querySelector('span').textContent = $('by').textContent;
  $('toast').querySelector('.nart').style.background = $('art').style.background;
  $('toast').classList.add('upnext');
  toast();
  clearTimeout(flashing);
  flashing = setTimeout(() => { if (told) return; $('toast').classList.remove('upnext'); text.querySelector('small').textContent = 'Up next'; }, 4200);
}
function volume(step) {
  $('vol').value = Math.max(0, Math.min(100, +$('vol').value + step));
  $('vol').dispatchEvent(new Event('input'));
  flash(`Volume ${$('vol').value}%`);
}
Object.assign(ACTIONS, { volup: 'Volume up', voldown: 'Volume down', game: 'Game mode' });
for (const id of ['volup', 'voldown', 'game']) binds[id] = binds[id] || '';
apply();
desk.onAction(a => {
  if (a === 'volup') volume(5);
  if (a === 'voldown') volume(-5);
  if (a === 'game') setGame(!gaming);
  // wait a moment so the card shows the new state
  if (a === 'toggle') setTimeout(() => flash($('art').classList.contains('playing') ? 'Playing' : 'Paused'), 800);
  if (a === 'next') setTimeout(() => flash('Skipped'), 1200);
  if (a === 'prev') setTimeout(() => flash('Went back'), 1200);
});

// ---- Song radio: a station based on what's playing ----
$('fold').insertAdjacentHTML('beforebegin', `<button id="radio" aria-label="Song radio" title="Song radio">${svg('M12 11a1 1 0 100 2 1 1 0 000-2M8 8a6 6 0 000 8M16 8a6 6 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14')}</button>`);
$('radio').onclick = async () => {
  say('Starting radio…');
  if (onYT()) {
    const seed = list[at], r = await desk.ytradio(seed.id);
    if (r.error || !r.items.length) return say(r.error || 'No radio for this song.');
    playList([seed, ...r.items.filter(x => x.id !== seed.id)], 0);
  } else {
    const r = await desk.music('radio');
    if (r && r.error) return say(r.error);
  }
  say('Radio started');
};

// ---- Listening stats: counts songs you've heard for 30 seconds in this player ----
let stats = {};
try { stats = JSON.parse(localStorage.stats || '{}'); } catch (e) {}
let hearing = '', heard = 0, reached = '';
setInterval(() => {
  if (!$('art').classList.contains('playing')) return;
  const title = $('name').textContent, artist = $('by').textContent, key = `${title}|${artist}`;
  // only time that actually moved: a song stuck loading still says it's playing
  const spot = $('now').textContent, stuck = key === hearing && spot === reached;
  reached = spot;
  if (stuck) return;
  if (key !== hearing) { hearing = key; heard = 0; }
  heard += 5;
  const s = stats[key] || (stats[key] = { title, artist, plays: 0, secs: 0, first: Date.now() });
  s.secs += 5; s.src = onYT() ? 'youtube' : 'apple';
  s.art = $('art').style.background.match(/url\("?([^")]+)/)?.[1] || s.art;
  if (heard === 30) s.plays++;
  const now = new Date(), day = dayKey(now);
  // seconds and plays per day, for the Today and week views
  const log = (s.log || (s.log = {}))[day] || (s.log[day] = [0, 0]);
  log[0] += 5; if (heard === 30) log[1]++;
  (s.hrs || (s.hrs = {}))[now.getHours()] = (s.hrs[now.getHours()] || 0) + 5;
  // remember which song it is, so it can be played from the stats page
  if (onYT()) s.id = list[at].id;
  else if (!s.id) desk.music('now').then(r => { if (r?.item?.title === title) s.id = r.item.id; });
  when.days[day] = (when.days[day] || 0) + 5;
  when.hours[now.getHours()] = (when.hours[now.getHours()] || 0) + 5;
  localStorage.statsWhen = JSON.stringify(when);
  localStorage.stats = JSON.stringify(stats);
}, 5000);
// Days and hours listened, for the "when" figures
let when = { days: {}, hours: {} };
try { when = JSON.parse(localStorage.statsWhen) || when; } catch (e) {}
const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); };
const span = secs => secs < 3600 ? `${Math.round(secs / 60)}m` : `${Math.floor(secs / 3600)}h ${Math.round(secs % 3600 / 60)}m`;
// ---- Achievements and milestones ----
const ICON = {
  note: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 2-6 2 1 3 2 3 4 2-2 2-5 1-9z',
  star: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.600 3 1.3-6.2L3 9.500l6.3-.7z',
  people: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 4a4 4 0 010 7M18 14a7 7 0 014 7',
  moon: 'M20 14A8 8 0 1110 4a7 7 0 0010 10z',
  loop: 'M17 2l4 4-4 4M3 11v-1a4 4 0 014-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 01-4 4H3',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10 3 8 3.5 8.500 7 12 7zm0 0s2-4 4-3.500S15.500 7 12 7z' };
const read = (key, empty) => { try { return JSON.parse(localStorage[key]) || empty; } catch (e) { return empty; } };
let awards = read('awards', null), marks = read('milestones', []), unlockedBy = read('unlockedBy', {});
const named = s => s ? `${s.title} – ${s.artist}` : '';
// The line under an award that says which song earned it
const when_ = t => `${new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} at ${new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
const story = (id, what) => [what, unlockedBy[id] && `${id === 'first' ? 'Your first track' : 'Unlocked by'}: ${unlockedBy[id]}`,
  awards[id] && `Earned ${when_(awards[id])}`].filter(Boolean).join('\n');
function totals() {
  const all = Object.values(stats), songs = all.filter(s => s.plays), artists = {};
  for (const s of songs) {
    const a = artists[s.artist] || (artists[s.artist] = { name: s.artist, plays: 0, secs: 0, art: '', top: 0 });
    a.plays += s.plays; a.secs += s.secs;
    if (s.art && s.plays > a.top) { a.top = s.plays; a.art = s.art; }
  }
  let streak = 0;
  // a streak still stands until a whole day is missed
  for (let i = when.days[daysAgo(0)] ? 0 : 1; when.days[daysAgo(i)]; i++) streak++;
  const day = {}, hour = when.hours, played = Object.keys(when.days);
  for (const x of all) for (const [d, [, n]] of Object.entries(x.log || {})) if (n) day[d] = (day[d] || 0) + 1;
  const most = list => list.reduce((n, v) => Math.max(n, v), 0);
  const on = date => played.some(d => d.endsWith(date)) ? 1 : 0;
  const hours = (from, to) => { let n = 0; for (let h = from; h < to; h++) n += hour[h] || 0; return n; };
  // read from storage: the heart list isn't set up yet the first time this runs
  const hearts = read('hearts', []).length;
  return { all, songs, artists: Object.values(artists), streak, hearts,
    days: played.length, longest: most(Object.values(when.days)), busiest: most(Object.values(day)),
    weekend: played.filter(d => { const [y, m, n] = d.split('-').map(Number); return [0, 6].includes(new Date(y, m - 1, n).getDay()); }).reduce((n, d) => n + when.days[d], 0),
    morning: hours(5, 8), lunch: hours(12, 14), clock: [...Array(24).keys()].filter(h => hour[h]).length,
    fan: most(Object.values(artists).map(a => a.plays)), loyal: most(Object.values(artists).map(a => a.secs)),
    yt: songs.filter(x => x.src === 'youtube').length,
    xmas: on('-12-25'), newyear: on('-1-1'), spooky: on('-10-31'),
    secs: all.reduce((n, s) => n + s.secs, 0), plays: songs.reduce((n, s) => n + s.plays, 0),
    repeat: songs.reduce((n, s) => Math.max(n, s.plays), 0),
    night: [2, 3, 4].reduce((n, h) => n + (when.hours[h] || 0), 0),
    sources: new Set(all.map(s => s.src).filter(Boolean)).size };
}
// id, name, what to do, icon, target, progress
const AWARDS = [
  ['first', 'First track', 'Play your first song', 'note', 1, t => t.all.length],
  ['p50', 'Warmed up', '50 plays', 'note', 50, t => t.plays],
  ['p500', 'Heavy rotation', '500 plays', 'star', 500, t => t.plays],
  ['h1', 'One hour in', 'Listen for 1 hour', 'clock', 3600, t => t.secs],
  ['h10', 'Ten hours deep', 'Listen for 10 hours', 'clock', 36000, t => t.secs],
  ['h100', 'Centurion', 'Listen for 100 hours', 'star', 360000, t => t.secs],
  ['a10', 'Explorer', 'Play 10 artists', 'people', 10, t => t.artists.length],
  ['a50', 'Crate digger', 'Play 50 artists', 'people', 50, t => t.artists.length],
  ['r10', 'On repeat', 'Play one song 10 times', 'loop', 10, t => t.repeat],
  ['s3', 'Habit forming', '3 days in a row', 'flame', 3, t => t.streak],
  ['s7', 'Full week', '7 days in a row', 'flame', 7, t => t.streak],
  ['s30', 'Unstoppable', '30 days in a row', 'flame', 30, t => t.streak],
  ['owl', 'Night owl', '30 minutes between 2 and 5am', 'moon', 1800, t => t.night],
  ['both', 'Both worlds', 'Play from Apple and YT Music', 'star', 2, t => t.sources],
  ['p100', 'Triple digits', '100 plays', 'note', 100, t => t.plays],
  ['p1000', 'Four figures', '1,000 plays', 'star', 1000, t => t.plays],
  ['p5000', 'No skips in life', '5,000 plays', 'star', 5000, t => t.plays],
  ['h50', 'Two days of noise', 'Listen for 50 hours', 'clock', 180000, t => t.secs],
  ['h250', 'Permanent soundtrack', 'Listen for 250 hours', 'star', 900000, t => t.secs],
  ['u100', 'Deep shelves', 'Play 100 different songs', 'note', 100, t => t.songs.length],
  ['u500', 'Walking jukebox', 'Play 500 different songs', 'star', 500, t => t.songs.length],
  ['a100', 'Talent scout', 'Play 100 artists', 'people', 100, t => t.artists.length],
  ['a250', 'Festival line-up', 'Play 250 artists', 'people', 250, t => t.artists.length],
  ['r25', 'Stuck in your head', 'Play one song 25 times', 'loop', 25, t => t.repeat],
  ['r50', 'Obsessed', 'Play one song 50 times', 'loop', 50, t => t.repeat],
  ['r100', 'Send help', 'Play one song 100 times', 'loop', 100, t => t.repeat],
  ['fan', 'Superfan', '100 plays of one artist', 'people', 100, t => t.fan],
  ['loyal', 'Ride or die', '10 hours of one artist', 'heart', 36000, t => t.loyal],
  ['s14', 'Fortnight', '14 days in a row', 'flame', 14, t => t.streak],
  ['s100', 'Hundred day streak', '100 days in a row', 'flame', 100, t => t.streak],
  ['s365', 'A year straight', '365 days in a row', 'flame', 365, t => t.streak],
  ['d30', 'Regular', 'Listen on 30 different days', 'calendar', 30, t => t.days],
  ['d100', 'Part of the furniture', 'Listen on 100 different days', 'calendar', 100, t => t.days],
  ['long3', 'Long session', '3 hours in one day', 'clock', 10800, t => t.longest],
  ['long8', 'All-dayer', '8 hours in one day', 'flame', 28800, t => t.longest],
  ['mix50', 'Variety pack', '50 different songs in one day', 'note', 50, t => t.busiest],
  ['early', 'Early bird', '30 minutes between 5 and 8am', 'sun', 1800, t => t.morning],
  ['lunch', 'Lunch break', '1 hour between 12 and 2pm', 'sun', 3600, t => t.lunch],
  ['clock', 'Round the clock', 'Listen in all 24 hours of the day', 'clock', 24, t => t.clock],
  ['weekend', 'Weekend warrior', '10 hours at weekends', 'calendar', 36000, t => t.weekend],
  ['yt50', 'Tube traveller', '50 different songs from YT Music', 'note', 50, t => t.yt],
  ['l1', 'First love', 'Heart a song', 'heart', 1, t => t.hearts],
  ['l25', 'Soft spot', 'Heart 25 songs', 'heart', 25, t => t.hearts],
  ['l100', 'Big heart', 'Heart 100 songs', 'heart', 100, t => t.hearts],
  ['xmas', 'Christmas spirit', 'Listen on Christmas Day', 'gift', 1, t => t.xmas],
  ['nye', 'Fresh start', 'Listen on New Year’s Day', 'gift', 1, t => t.newyear],
  ['boo', 'Spooky season', 'Listen on Halloween', 'moon', 1, t => t.spooky]];
const waiting = [];
function checkAwards() {
  const t = totals(), first = !awards;
  awards = awards || {};
  const current = $('art').classList.contains('playing') ? named({ title: $('name').textContent, artist: $('by').textContent }) : '';
  // the first song is still on record even if it was earned before this update
  if (!unlockedBy.first && t.all.length) unlockedBy.first = named(t.all[0]);
  if (!unlockedBy.r10 && t.repeat >= 10) unlockedBy.r10 = named(t.songs.find(s => s.plays >= 10));
  // ones added by an update and already met are filled in quietly, not thrown at you all at once
  const known = read('awardsKnown', ['first', 'p50', 'p500', 'h1', 'h10', 'h100', 'a10', 'a50', 'r10', 's3', 's7', 's30', 'owl', 'both']);
  for (const [id, name, what, icon, target, value] of AWARDS) {
    if (awards[id] || value(t) < target) continue;
    awards[id] = Date.now();
    if (first || !known.includes(id)) continue;
    if (!unlockedBy[id]) unlockedBy[id] = current;
    waiting.push({ label: 'Achievement unlocked', title: name, sub: story(id, what), icon });
  }
  // Milestones: a favourite song's 10th, 25th, 50th and 100th play, every 100 plays, every 10 hours
  const reached = [...t.songs.flatMap(s => [10, 25, 50, 100].filter(n => s.plays >= n)
    .map(n => ({ id: `${s.title}|${s.artist}|${n}`, title: `${n} plays`, sub: s.title, icon: 'loop' }))),
    ...[...Array(Math.floor(t.plays / 100))].map((_, i) => ({ id: `p${i}`, title: `${(i + 1) * 100} songs played`, sub: 'All time', icon: 'note' })),
    ...[...Array(Math.floor(t.secs / 36000))].map((_, i) => ({ id: `h${i}`, title: `${(i + 1) * 10} hours listened`, sub: 'All time', icon: 'clock' }))];
  for (const m of reached) {
    if (marks.some(o => o.id === m.id)) continue;
    marks.push({ ...m, at: Date.now() });
    if (!first) waiting.push({ ...m, label: 'Milestone', sub: m.sub === 'All time' && current ? `Reached with ${current}` : m.sub });
  }
  localStorage.awards = JSON.stringify(awards);
  localStorage.awardsKnown = JSON.stringify(AWARDS.map(a => a[0]));
  localStorage.unlockedBy = JSON.stringify(unlockedBy);
  localStorage.milestones = JSON.stringify(marks);
}
// The celebration: its own card, confetti, then the words drift away
document.body.insertAdjacentHTML('beforeend', '<div id="award" role="status" hidden><svg class="edge" aria-hidden="true"><path pathLength="1"/><path pathLength="1"/></svg><i></i><div><small></small><b></b><span></span></div></div>');
function confetti(box) {
  if (gaming) return;
  const colours = ['var(--a)', 'var(--b)', '#ffd84d', '#fff', '#5cf2ff', '#ff4fd8'];
  for (let i = 0; i < 80; i++) {
    const bit = document.createElement('u'), angle = Math.random() * Math.PI * 2, far = 60 + Math.random() * 150;
    const x = Math.cos(angle) * far * 1.4, y = Math.sin(angle) * far - 40, spin = Math.random() * 900 - 450;
    bit.className = 'confetti';
    bit.style.cssText = `left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;background:${colours[i % colours.length]};height:${i % 3 ? 11 : 6}px`;
    document.body.append(bit);
    bit.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${x}px,${y}px) rotate(${spin}deg)`, opacity: 1, offset: .45 },
      { transform: `translate(${x * 1.15}px,${y + 150}px) rotate(${spin * 1.8}deg)`, opacity: 0 }
    ], { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => bit.remove();
  }
}
function celebrate(next) {
  const el = $('award'), [edge, badge, words] = el.children, [label, title, sub] = words.children;
  badge.innerHTML = svg(ICON[next.icon]);
  label.textContent = next.label;
  sub.textContent = next.sub;
  title.textContent = '';
  Array.from(next.title).forEach((letter, i) => {
    const s = document.createElement('s');
    s.textContent = letter; s.style.setProperty('--i', i); title.append(s);
  });
  el.className = ''; el.hidden = false;
  const w = el.offsetWidth, h = el.offsetHeight, r = 19, mid = w / 2;
  edge.children[0].setAttribute('d', `M${mid} 1H${w - 1 - r}a${r} ${r} 0 0 1 ${r} ${r}V${h - 1 - r}a${r} ${r} 0 0 1 ${-r} ${r}H${mid}`);
  edge.children[1].setAttribute('d', `M${mid} 1H${1 + r}a${r} ${r} 0 0 0 ${-r} ${r}V${h - 1 - r}a${r} ${r} 0 0 0 ${r} ${r}H${mid}`);
  // over the player when it's open, otherwise where the small card lives
  const player = $('p').getBoundingClientRect(), card = $('toast').getBoundingClientRect();
  const x = want ? player.left + (player.width - el.offsetWidth) / 2 : Math.min(card.left, innerWidth - el.offsetWidth - 16);
  const y = want ? player.top + 70 : $('toast').classList.contains('show') ? card.bottom + 12 : Math.max(16, $('toast').offsetTop);
  el.style.left = `${Math.max(8, x)}px`;
  el.style.top = `${Math.min(y, innerHeight - el.offsetHeight - 8)}px`;
  setTimeout(() => confetti(el.getBoundingClientRect()), 600);
  setTimeout(() => el.classList.add('out'), 4700);
  setTimeout(() => { el.hidden = true; }, 6700);
}
// One at a time
setInterval(() => {
  if (!waiting.length || unlocked || !$('award').hidden) return;
  const next = waiting.shift();
  if ($('popups').checked || next.replay) celebrate(next);
}, 700);
document.head.insertAdjacentHTML('beforeend', `<style>
#award{position:fixed;z-index:30;width:300px;box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:16px;border-radius:20px;pointer-events:none}
#award[hidden]{display:none}
#award::before,#award::after{content:'';position:absolute;inset:0;border-radius:inherit;z-index:-1}
#award::before{background:color-mix(in srgb,var(--bg) 92%,#000);animation:fade-in .45s .35s ease both;
  box-shadow:inset 40px 30px 60px -40px var(--a),0 0 40px color-mix(in srgb,var(--a) 55%,transparent)}
#award::after{z-index:0;background:linear-gradient(105deg,transparent 40%,#ffffff4d 50%,transparent 60%) 150% 0/300% 100% no-repeat;animation:shine 1.1s .8s ease-out both}
#award .edge{position:absolute;inset:0;width:100%;height:100%;overflow:visible;margin:0;
  filter:drop-shadow(0 0 4px var(--a)) drop-shadow(0 0 14px var(--a))}
#award .edge path{fill:none;stroke:color-mix(in srgb,var(--a) 45%,#fff3ea);stroke-width:2.2px;stroke-dasharray:1 1;animation:trace .7s cubic-bezier(.45,0,.25,1) both}
#award>i{flex:none;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,var(--a),var(--b));
  animation:badge .8s .5s cubic-bezier(.2,1.5,.4,1) both}
#award>i svg{width:28px;height:28px}
#award div{flex:1;min-width:0}
#award small,#award span{display:block;animation:lift .45s .6s ease both}
#award small{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--b)}
#award span{font-size:12px;opacity:.7;animation-delay:.85s}
#award b{display:block;font-size:19px;line-height:1.25}
#award>i{position:relative;z-index:1}#award div{position:relative;z-index:1}
#award s{display:inline-block;text-decoration:none;white-space:pre;animation:letter .4s cubic-bezier(.2,1.6,.4,1) both;animation-delay:calc(.65s + var(--i) * 28ms)}
#award.out s{animation:drift .45s ease-in both;animation-delay:calc(var(--i) * 22ms)}
#award.out small,#award.out span{animation:drift .5s .15s ease-in both}
#award.out>i{animation:badge-out .5s .45s ease-in both}
#award.out::before{animation:fade-out .45s .8s ease both}
#award.out::after{display:none}
#award.out .edge path{animation:retract .9s 1s cubic-bezier(.45,0,.25,1) both}
.confetti{position:fixed;z-index:31;width:7px;border-radius:2px;pointer-events:none;text-decoration:none}
body.game #award *,body.game #award,body.game #award::before,body.game #award::after{animation:none}
@keyframes badge{from{scale:0;rotate:-200deg}}
@keyframes badge-out{to{scale:0;rotate:160deg}}
@keyframes shine{to{background-position:-50% 0}}
@keyframes trace{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes retract{from{stroke-dashoffset:0}to{stroke-dashoffset:1}}
@keyframes fade-in{from{opacity:0}}
@keyframes fade-out{to{opacity:0}}
@keyframes lift{from{opacity:0;translate:0 8px}}
@keyframes letter{from{opacity:0;translate:0 12px;scale:.4}}
@keyframes drift{to{opacity:0;translate:0 -16px;filter:blur(6px)}}</style>`);
$('looks').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="popups"> Achievement pop-ups</label>');
$('popups').checked = localStorage.popups !== 'off';
$('popups').onchange = e => localStorage.popups = e.target.checked ? 'on' : 'off';
setInterval(checkAwards, 5000);
checkAwards();

// ---- The stats page ----
const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
// A cover, or the first letter on a gradient when there isn't one saved yet
function cover(art, name, cls) {
  const el = make('i', cls, art ? '' : (name || '?').trim().charAt(0).toUpperCase());
  if (art) el.style.backgroundImage = `url("${art.replace(/"/g, '%22')}")`;
  return el;
}
function ranked(title, rows) {
  const box = make('section');
  box.append(make('h2', '', title));
  rows.forEach(([art, name, sub, amount, share, round], i) => {
    const row = make('div', 'rank'), words = make('div', 'words'), bar = make('u');
    bar.style.width = `${Math.max(4, share * 100)}%`;
    words.append(make('b', '', name), make('span', '', sub), bar);
    row.append(make('em', '', i + 1), cover(art, name, round ? 'round' : ''), words, make('strong', '', amount));
    box.append(row);
  });
  return box;
}
// ---- Playing and browsing from the stats page ----
async function findSong(s) {
  if (!s.id) {
    // older entries didn't record which song it was, so look it up by name
    const q = `${s.title} ${s.artist}`;
    const r = s.src === 'youtube' ? await desk.youtube(q) : await desk.music('search', q);
    const songs = (r.items || []).filter(x => !x.kind || x.kind === 'song');
    const hit = songs.find(x => x.title === s.title) || songs[0];
    if (!hit) return null;
    s.id = hit.id; localStorage.stats = JSON.stringify(stats);
  }
  return { id: s.id, src: s.src === 'youtube' ? 'youtube' : undefined, title: s.title, artist: s.artist, art: s.art || '' };
}
async function playStat(s) {
  say(`Playing ${s.title}`);
  const x = await findSong(s);
  if (!x) return say('Couldn’t find that song.');
  x.src === 'youtube' ? playList([x], 0) : start({ songs: [x.id], shuffle: false });
}
// Plays a list from one source (the two can't share a queue), the one you're searching first
async function playMix(songs, shuffle) {
  const source = x => x.src === 'youtube' ? 'youtube' : 'apple';
  const use = songs.some(x => source(x) === tab) ? tab : source(songs[0]);
  say('Loading your songs…');
  const found = (await Promise.all(songs.filter(x => source(x) === use).slice(0, 25).map(findSong))).filter(Boolean);
  if (!found.length) return say('Couldn’t find those songs.');
  if (shuffle) found.sort(() => Math.random() - .5);
  use === 'youtube' ? playList(found, 0) : start({ songs: found.map(x => x.id), shuffle: false });
}
async function openArtist(a) {
  if (a.src === 'youtube') { choose('youtube'); $('q').value = a.name; return $('q').onkeydown({ key: 'Enter' }); }
  const r = await desk.music('artists', a.name);
  const hit = (r.items || []).find(x => x.title === a.name) || r.items?.[0];
  if (hit) openCollection(hit, 'artist'); else say(r.error || 'Couldn’t find that artist.');
}
const clickable = (el, label, fn) => {
  el.classList.add('tap'); el.tabIndex = 0; el.setAttribute('role', 'button'); el.title = label;
  el.onclick = fn;
  el.onkeydown = e => { if (e.key === 'Enter') fn(e); };
  return el;
};
const songMenu = (el, s) => el.oncontextmenu = async e => {
  e.preventDefault();
  const at_ = { clientX: e.clientX, clientY: e.clientY, preventDefault() {}, stopPropagation() {} };
  const x = await findSong(s);
  if (x) openMenu(at_, x, 'song');
};

// What the page is showing: all time, or only certain days
let range = { name: 'All time', days: null }, open = { songs: false, artists: false };
function inRange() {
  return Object.values(stats).map(s => {
    if (!range.days) return s;
    let secs = 0, plays = 0;
    for (const d of range.days) { secs += s.log?.[d]?.[0] || 0; plays += s.log?.[d]?.[1] || 0; }
    // keep a link to the stored entry so a looked-up id is saved
    return Object.assign(Object.create(s), { secs, plays });
  }).filter(s => s.secs);
}
const lastDays = n => [...Array(n).keys()].map(daysAgo);

function showStats() {
  const keep = $('grid').querySelector('.stats') ? $('grid').scrollTop : 0;
  request++; front = false; drawPins(); $('grid').textContent = ''; $('grid').classList.remove('recent'); $('head').textContent = '';
  checkAwards();
  const t = totals(), page = make('div', 'sec stats');
  const here = inRange(), songs = here.filter(s => s.plays).sort((a, b) => b.plays - a.plays || b.secs - a.secs);
  const byArtist = {};
  for (const s of here) {
    const a = byArtist[s.artist] || (byArtist[s.artist] = { name: s.artist, plays: 0, secs: 0, art: '', src: s.src });
    a.plays += s.plays; a.secs += s.secs; a.art = a.art || s.art;
  }
  const artists = Object.values(byArtist).filter(a => a.plays).sort((a, b) => b.secs - a.secs);
  const secs = here.reduce((n, s) => n + s.secs, 0), plays = songs.reduce((n, s) => n + s.plays, 0);
  const show_ = (name, days) => { range = { name, days }; showStats(); };

  const tabs = make('div', 'ranges');
  for (const [name, days] of [['All time', null], ['This week', lastDays(7)], ['Today', lastDays(1)]]) {
    const b = make('button', range.name === name ? 'on' : '', name);
    b.onclick = () => show_(name, days); tabs.append(b);
  }
  if (!['All time', 'This week', 'Today'].includes(range.name)) tabs.append(make('button', 'on', range.name));
  page.append(tabs);

  const hero = make('div', 'hero'), words = make('div', 'words'), top = songs[0];
  if (top?.art) hero.style.setProperty('--hero', `url("${top.art.replace(/"/g, '%22')}")`);
  words.append(make('small', '', top ? `Top song · ${range.name}` : range.name), make('b', '', top ? top.title : 'Nothing yet'),
    make('span', '', top ? `${top.artist} · ${top.plays} ${top.plays === 1 ? 'play' : 'plays'} · ${span(top.secs)}` : 'A song counts after 30 seconds.'));
  const big = make('div', 'big');
  big.append(make('b', '', span(secs)), make('span', '', 'all songs together'));
  hero.append(cover(top?.art, top?.title, ''), words, big);
  if (top) { clickable(hero, `Play ${top.title}`, () => playStat(top)); songMenu(hero, top); }
  page.append(hero);

  if (top) {
    const actions = make('div', 'ranges');
    for (const [label, mix] of [['▶ Play my top songs', false], ['⇄ Shuffle them', true]]) {
      const b = make('button', '', label);
      b.onclick = () => playMix(songs, mix); actions.append(b);
    }
    const any = make('button', '', '✦ Surprise me');
    any.onclick = () => playStat(here[Math.floor(Math.random() * here.length)]);
    actions.append(any); page.append(actions);
  }

  const days = Object.entries(when.days), best = [...days].sort((a, b) => b[1] - a[1])[0];
  const hour = Object.entries(when.hours).sort((a, b) => b[1] - a[1])[0];
  let longest = 0, run = 0, last_ = null;
  for (const d of days.map(([k]) => { const [y, m, n] = k.split('-').map(Number); return Date.UTC(y, m - 1, n) / 864e5; }).sort((a, b) => a - b)) {
    run = d - last_ === 1 ? run + 1 : 1; last_ = d; longest = Math.max(longest, run);
  }
  const niceDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const jump = which => () => { open[which] = true; showStats(); $('grid').querySelector(`[data-list=${which}]`)?.scrollIntoView({ behavior: 'smooth' }); };
  const figures = make('div', 'figures');
  for (const [value, label, fn] of [[plays, 'plays'], [songs.length, 'songs', songs.length && jump('songs')],
    [artists.length, 'artists', artists.length && jump('artists')],
    [span(days.length ? days.reduce((n, d) => n + d[1], 0) / days.length : 0), 'average per day'],
    [best ? span(best[1]) : '–', best ? `best day, ${niceDay(best[0])}` : 'best day', best && (() => show_(niceDay(best[0]), [best[0]]))],
    [`${t.streak} · ${longest}`, 'streak now · longest'],
    [hour ? `${String(hour[0]).padStart(2, '0')}:00` : '–', 'favourite hour'],
    [t.all.filter(s => s.first > Date.now() - 6048e5).length, 'new this week'],
    [plays ? `${Math.round(secs / plays / 60 * 10) / 10}m` : '–', 'per play']]) {
    const f = make('div'); f.append(make('b', '', value), make('span', '', label));
    if (fn) clickable(f, `Show ${label}`, fn);
    figures.append(f);
  }
  page.append(figures);

  // the last week: press a day to see just that day
  const week = [6, 5, 4, 3, 2, 1, 0].map(n => {
    const d = new Date(); d.setDate(d.getDate() - n);
    return [n ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : 'Today', when.days[daysAgo(n)] || 0, daysAgo(n)];
  });
  const most = Math.max(...week.map(w => w[1]), 1), chart = make('section'), bars = make('div', 'week');
  const readout = make('h2', '', `Last 7 days · ${span(week.reduce((n, w) => n + w[1], 0))}`);
  chart.append(readout, bars);
  for (const [day, amount, key] of week) {
    const col = make('div'), bar = make('u'), track = make('div', 'track');
    bar.style.height = `${amount / most * 100}%`; track.append(bar); col.append(track, make('span', '', day));
    clickable(col, `${day}: ${span(amount)}`, () => show_(day, [key]));
    if (range.days?.length === 1 && range.days[0] === key) col.classList.add('on');
    bars.append(col);
  }
  page.append(chart);

  const clock = make('section'), hours = make('div', 'hours'), peak = Math.max(...Object.values(when.hours), 1);
  const caption = make('h2', '', 'When you listen');
  clock.append(caption, hours);
  for (let h = 0; h < 24; h++) {
    const col = make('div'), bar = make('u'), at_ = `${String(h).padStart(2, '0')}:00`;
    bar.style.height = `${Math.max(3, (when.hours[h] || 0) / peak * 100)}%`; col.append(bar); col.title = `${at_}: ${span(when.hours[h] || 0)}`;
    col.onmouseenter = () => caption.textContent = `${at_} · ${span(when.hours[h] || 0)}`;
    col.onmouseleave = () => caption.textContent = 'When you listen';
    hours.append(col);
  }
  page.append(clock);

  const yts = here.reduce((n, s) => n + (s.src === 'youtube' ? s.secs : 0), 0);
  const known = here.reduce((n, s) => n + (s.src ? s.secs : 0), 0);
  if (known) {
    const split = make('section'), line = make('div', 'split'), apple = make('u');
    apple.style.width = `${(known - yts) / known * 100}%`; line.append(apple);
    split.append(make('h2', '', `Apple ${Math.round((known - yts) / known * 100)}% · YT Music ${Math.round(yts / known * 100)}%`), line);
    page.append(split);
  }

  const listing = (which, title, rows, items, act, label) => {
    if (!rows.length) return;
    const box = ranked(title, rows.slice(0, open[which] ? 25 : 5));
    box.dataset.list = which;
    box.querySelectorAll('.rank').forEach((row, i) => {
      clickable(row, `${label} ${rows[i][1]}`, () => act(items[i]));
      if (which !== 'artists') songMenu(row, items[i]);
    });
    if (rows.length > 5) {
      const more = make('button', 'more', open[which] ? 'Show less' : `Show more (${Math.min(rows.length, 25)})`);
      more.onclick = () => { open[which] = !open[which]; showStats(); };
      box.append(more);
    }
    page.append(box);
  };
  listing('songs', 'Top songs', songs.map(s => [s.art, s.title, s.artist, `${s.plays}×`, s.plays / songs[0].plays]), songs, playStat, 'Play');
  listing('artists', 'Top artists', artists.map(a => [a.art, a.name, `${a.plays} ${a.plays === 1 ? 'play' : 'plays'}`, span(a.secs), a.secs / artists[0].secs, true]), artists, openArtist, 'Open');
  const fresh = t.all.filter(s => s.first).sort((a, b) => b.first - a.first);
  listing('fresh', 'Recently discovered', fresh.map(s => [s.art, s.title, s.artist,
    new Date(s.first).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), Math.min(1, s.secs / 600)]), fresh, playStat, 'Play');

  const got = AWARDS.filter(a => awards[a[0]]).length;
  const trophies = make('section'), grid = make('div', 'trophies');
  trophies.append(make('h2', '', `Achievements · ${got} of ${AWARDS.length}`), grid);
  for (const [id, name, what, icon, target, value] of AWARDS) {
    const card = make('div', awards[id] ? 'got' : ''), badge = make('i'), bar = make('u');
    badge.innerHTML = svg(ICON[icon]);
    const done = awards[id] ? 1 : Math.min(1, value(t) / target);
    bar.style.width = `${done * 100}%`;
    card.append(badge, make('b', '', name), make('span', '', what), bar);
    if (awards[id] && unlockedBy[id]) card.insertBefore(make('small', '', unlockedBy[id]), bar);
    if (awards[id]) card.insertBefore(make('em', '', when_(awards[id])), bar);
    // earned ones celebrate again; locked ones say how close you are
    clickable(card, awards[id] ? `Unlocked ${new Date(awards[id]).toLocaleDateString('en-GB')}` : `${Math.floor(done * 100)}% there`, () => {
      if (awards[id]) waiting.push({ label: 'Achievement unlocked', title: name, sub: story(id, what), icon, replay: true });
      else say(`${name}: ${Math.floor(done * 100)}% there`);
    });
    grid.append(card);
  }
  page.append(trophies);

  if (marks.length) {
    const recentMarks = make('section');
    recentMarks.append(make('h2', '', 'Milestones'));
    for (const m of [...marks].sort((a, b) => b.at - a.at).slice(0, 6)) {
      const row = make('div', 'mark');
      row.append(make('b', '', m.title), make('span', '', m.sub), make('em', '', new Date(m.at).toLocaleDateString('en-GB')));
      clickable(row, 'Celebrate it again', () => waiting.push({ ...m, label: 'Milestone', replay: true }));
      recentMarks.append(row);
    }
    page.append(recentMarks);
  }

  const reset = make('div', 'reset');
  const ask_ = () => {
    reset.textContent = '';
    const b = make('button', 'danger', 'Reset my stats');
    b.onclick = confirmReset; reset.append(b);
  };
  const confirmReset = () => {
    reset.textContent = '';
    const yes = make('button', 'danger', 'Yes, delete them'), no = make('button', '', 'Keep them');
    yes.onclick = () => {
      stats = {}; when = { days: {}, hours: {} }; awards = {}; marks = []; unlockedBy = {}; waiting.length = 0; hearing = ''; heard = 0;
      for (const key of ['stats', 'statsWhen', 'awards', 'milestones', 'unlockedBy']) localStorage.removeItem(key);
      range = { name: 'All time', days: null }; showStats(); say('Stats reset');
    };
    no.onclick = ask_;
    reset.append(make('span', '', 'Delete all stats, achievements and milestones? This can’t be undone.'), yes, no);
    no.focus();
    reset.scrollIntoView({ block: 'nearest' });
  };
  ask_();
  page.append(reset);
  $('grid').append(page);
  $('grid').scrollTop = keep;
}
document.head.insertAdjacentHTML('beforeend', `<style>
.stats{grid-column:1/-1;display:flex;flex-direction:column;gap:14px;padding:0 4px}
.stats h2{margin:0 0 8px;font-size:14px}
.stats section{padding:12px;border-radius:16px;background:#0004;border:1px solid #ffffff14}
.stats i{flex:none;width:42px;height:42px;border-radius:10px;background:linear-gradient(135deg,var(--a),var(--b)) center/cover;
  display:grid;place-items:center;font-style:normal;font-weight:700;color:#fff}
.stats i.round{border-radius:50%}
.stats .words{flex:1;min-width:0}.stats .words>*{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hero{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;gap:14px;padding:16px;border-radius:18px;
  background:linear-gradient(120deg,color-mix(in srgb,var(--a) 40%,transparent),color-mix(in srgb,var(--b) 25%,transparent))}
.hero::before{content:'';position:absolute;inset:-40px;z-index:-2;background:var(--hero,none) center/cover;filter:blur(28px) saturate(1.6)}
.hero::after{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#0009,#0006)}
.stats .hero>i{width:84px;height:84px;border-radius:14px;font-size:30px;box-shadow:0 8px 22px #0009}
.hero small{font-size:11px;font-weight:700;color:var(--b)}.hero .words b{font-size:19px}.hero .words span{opacity:.75;font-size:12px}
.hero .big{text-align:right}.hero .big b{display:block;font-size:30px;line-height:1.1}.hero .big span{opacity:.7;font-size:12px}
.figures{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.figures div{padding:10px 12px;border-radius:14px;background:color-mix(in srgb,var(--a) 15%,transparent)}
.figures b{display:block;font-size:19px}.figures span{display:block;opacity:.65;font-size:11px}
.week{display:flex;gap:8px}.week>div{flex:1;text-align:center}.week .track{height:70px;display:flex;align-items:flex-end;border-radius:6px;background:#ffffff0d}
.week u{display:block;width:100%;border-radius:6px;background:linear-gradient(var(--b),var(--a))}.week span{font-size:11px;opacity:.65}
.split{height:10px;border-radius:5px;overflow:hidden;background:#ff3d55}.split u{display:block;height:100%;background:linear-gradient(90deg,var(--a),var(--b))}
.rank{display:flex;align-items:center;gap:10px;padding:5px 0}.rank em{width:14px;font-style:normal;opacity:.5;font-size:12px}
.rank .words span{opacity:.6;font-size:11px}.rank strong{font-size:13px}
.rank u{height:3px;margin-top:3px;border-radius:2px;background:linear-gradient(90deg,var(--a),var(--b))}
.trophies{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}
.trophies>div{padding:10px 8px;border-radius:14px;text-align:center;background:#ffffff0a;border:1px solid #ffffff14}
.trophies i{margin:0 auto 6px;border-radius:50%;background:#ffffff14}.trophies b,.trophies span{display:block;font-size:12px}
.trophies span{font-size:10px;opacity:.65;min-height:26px}.trophies u{display:block;height:3px;border-radius:2px;background:var(--b)}
.trophies>div:not(.got){opacity:.6}
.trophies>.got{border-color:color-mix(in srgb,var(--a) 70%,transparent);box-shadow:0 0 14px color-mix(in srgb,var(--a) 35%,transparent)}
.trophies>.got i{background:linear-gradient(135deg,var(--a),var(--b))}
.mark{display:flex;gap:10px;font-size:12px;padding:3px 0}.mark span{flex:1;min-width:0;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mark em{font-style:normal;opacity:.5}
.reset{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;font-size:12px}.reset span{width:100%;text-align:center}
.reset button{padding:8px 16px;border-radius:20px;border:1px solid #ffffff30}
.reset .danger,.reset .danger:hover{background:#d92b3a;border-color:#ff6b78;color:#fff;font-weight:700}
.trophies>.got{cursor:pointer}</style>`);
$('played').insertAdjacentHTML('afterend', '<button id="statsbtn">Stats</button>');
$('statsbtn').onclick = showStats;

// ---- Visualiser and game mode ----
$('p').insertAdjacentHTML('beforeend', `<div id="viz" aria-hidden="true">${'<b></b>'.repeat(28)}</div>`);
[...$('viz').children].forEach((bar, i) => { bar.style.animationDuration = `${.55 + (i * 7 % 11) / 14}s`; bar.style.animationDelay = `-${(i * 5 % 13) / 10}s`; });
$('looks').insertAdjacentHTML('beforeend', `<label><input type="checkbox" id="vis"> Visualiser (pulsing lights)</label>
<label><input type="checkbox" id="bars"> Show bars too</label>
<label><input type="checkbox" id="game"> Game mode (lighter looks, small player)</label>`);
let gaming = false;
const refreshViz = () => document.body.classList.toggle('viz', $('vis').checked && !gaming && $('art').classList.contains('playing'));
$('vis').checked = localStorage.vis === 'on';
$('vis').onchange = e => { localStorage.vis = e.target.checked ? 'on' : 'off'; refreshViz(); };
new MutationObserver(refreshViz).observe($('art'), { attributes: true, attributeFilter: ['class'] });
function setGame(on) {
  gaming = on; $('game').checked = on;
  document.body.classList.toggle('game', on);
  // fades are paused while gaming, then go back to your own setting
  $('fade').checked = !on && localStorage.fade !== 'off';
  refreshViz();
  if (on) { goSmallOnce(); flash('Game mode on'); }
  else flash('Game mode off');
}
function goSmallOnce() { if (want) show(false); }
$('game').onchange = e => setGame(e.target.checked);

document.head.insertAdjacentHTML('beforeend', `<style>
#statsbtn{border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:20px;padding:6px 14px}

#viz{display:none;position:absolute;left:18px;right:18px;bottom:2px;height:14px;gap:3px;align-items:flex-end;pointer-events:none}
#viz b{flex:1;height:100%;border-radius:3px 3px 0 0;background:linear-gradient(var(--b),var(--a));transform-origin:bottom;animation:bounce ease-in-out infinite alternate}
@keyframes bounce{from{transform:scaleY(.15)}to{transform:scaleY(1)}}
body.viz #viz{display:flex}body.viz #p>#viz{opacity:.75}#p.off>#viz{display:none}
body.game *,body.game *::before,body.game *::after{animation:none!important;transition:none!important}
body.game .ring{filter:none!important}body.game .backdrop{display:none!important}body.game #viz{display:none}</style>`);

// Beat-following bars: listens to the PC's sound output, only while the visualiser is showing and music plays.
// Nothing is recorded or saved. If listening isn't possible, the timed animation carries on.
let ear = null, opening = false, deaf = false;
// the visualiser and the wavy outline both need to hear the music, but only while it plays
const wantsEar = () => document.body.classList.contains('viz') || (document.body.classList.contains('petting') && $('art').classList.contains('playing')) || (document.body.classList.contains('full') && localStorage.fx !== 'off' && $('art').classList.contains('playing')) || (document.body.classList.contains('waving') && $('art').classList.contains('playing'));
$('looks').insertAdjacentHTML('beforeend', '<label><span>Visualiser and wave hear</span><select id="hears" class="btn"><option value="music">Music only</option><option value="pc">All PC sound</option></select></label>');
$('hears').value = localStorage.hears || 'music';
const listenNow = () => desk.listen({ mode: $('hears').value, youtube: onYT() });
function listenAgain() { deaf = false; stopListening(); if (wantsEar()) listenNow(); }
$('hears').onchange = e => { localStorage.hears = e.target.value; listenAgain(); };
let wasYT = onYT();
setInterval(() => { if (onYT() !== wasYT) { wasYT = onYT(); listenAgain(); } }, 1000);
async function startListening() {
  if (ear || opening) return;
  opening = true;
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    stream.getVideoTracks().forEach(t => t.stop());
    if (!stream.getAudioTracks().length) throw new Error('no audio');
    const audio = new AudioContext(), analyser = audio.createAnalyser();
    analyser.fftSize = 256; analyser.smoothingTimeConstant = .6;
    const source = audio.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    source.connect(analyser);
    // a second, unsmoothed ear for drum hits: what counts is a sudden rise in the low end, not how loud it is
    const hits = audio.createAnalyser(); hits.fftSize = 2048; hits.smoothingTimeConstant = 0; source.connect(hits);
    const low = new Float32Array(hits.frequencyBinCount);
    let biggest = 0, since = 0, lately = 0, top = 0, calm = 0, heardFor = 0, rest = 0, tune = '';
    const past = [0, 0, 0], older = [new Float32Array(400), new Float32Array(400), new Float32Array(400)];
    let punch = 0;
    // once the hits keep a steady time, stay on it: a beat the ear misses still lands
    const gaps = [];
    let lastHit = 0, period = 0, guessed = 0, level = 0;
    const land = (power, real) => {
      const now = performance.now();
      if (real) {
        if (lastHit) {
          let gap = now - lastHit;
          while (gap > 750) gap /= 2;
          if (gap > 290) { gaps.push(gap); if (gaps.length > 8) gaps.shift(); }
          const middle = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
          period = gaps.length >= 5 && gaps.filter(g => Math.abs(g - middle) < middle * .08).length >= 5 ? middle : 0;
        }
        guessed = 0;
      }
      lastHit = now;
      window.waveHit = { at: now, power };
    };
    const listenForHits = () => {
      hits.getFloatFrequencyData(low);
      // the bottom end (about 47-95 Hz): kick drums, 808s and low toms
      let thump = 0;
      for (let i = 2; i <= 4; i++) thump += 10 ** (low[i] / 20) || 0;
      const rise = Math.max(0, thump - past.shift());
      past.push(thump);
      // snares, claps and hats are noise: much of the top end jumps at once, which a sung note doesn't
      const was = older.shift();
      let jumped = 0;
      for (let i = 0; i < 300; i++) if (low[90 + i] > -85 && low[90 + i] - was[i] > 7) jumped++;
      for (let i = 0; i < 300; i++) was[i] = low[90 + i] || -200;
      older.push(was);
      biggest = Math.max(rise, biggest * .998); punch = Math.max(jumped / 300, punch * .998); since++;
      const kicked = rise > biggest * .2 && rise > thump * .25 && rise > .0035;
      const snapped_ = jumped / 300 > Math.max(.38, punch * .6);
      level += (thump - level) * .01;
      if (since > 7 && (kicked || snapped_)) {
        since = 0;
        if (kicked) land(Math.min(1, .75 + rise / biggest * .25), true);
        else window.waveHit = { at: performance.now(), power: .7 };
      }
      // due now and nothing heard: play it anyway, a few times at most, while the bass is still there
      if (period && guessed < 4 && performance.now() - lastHit > period + 45 && thump > level * .5) {
        const late = lastHit + period;
        guessed++; since = 0; land(.8, false); lastHit = late;
      }
      // a drop: the bass goes away for a couple of seconds or more, then slams back. Anything less doesn't count.
      const name = $('name').textContent;
      if (name !== tune) { tune = name; top = calm = heardFor = 0; period = 0; gaps.length = 0; }
      heardFor++; rest--;
      lately += (thump - lately) * .023;
      top = Math.max(lately, top * .99985);
      const silent = !levels.some(v => v);   // a pause or the gap between songs isn't a build-up
      if (!silent && lately < top * .4) calm++;
      else if (silent) calm = 0;
      else if (lately > top * .7) {
        if (calm > 160 && heardFor > 400 && rest < 0 && lately > .03) { rest = 1300; window.waveDrop = performance.now(); }
        calm = 0;
      }
    };
    const levels = new Uint8Array(analyser.frequencyBinCount), bars = [...$('viz').children], small = [...$('tviz').children];
    document.body.classList.add('live');
    let quiet = 0, peak = .1;
    const draw = () => {
      analyser.getByteFrequencyData(levels);
      // Silence for 5 seconds while music plays means the sound can't be read (copy protection)
      quiet = levels.some(v => v) || !+$('vol').value || !$('art').classList.contains('playing') ? 0 : quiet + 1;
      if (quiet > 150 && $('hears').value === 'music') {
        deaf = true; stopListening();
        return say('Can’t read this music’s audio. Try “All PC sound” in Settings.');
      }
      bars.forEach((bar, i) => bar.style.transform = `scaleY(${Math.max(.08, (levels[1 + Math.floor(i * 1.8)] / 255) ** 2)})`);
      small.forEach((bar, i) => bar.style.transform = bars[i * 2].style.transform);
      const bass = (levels[1] + levels[2] + levels[3]) / 765;
      // measured against the recent loudest, so it still pulses at low volume
      peak = Math.max(bass, peak * .995, .1);
      const beat = (bass / peak) ** 4;
      window.waveLevels = levels;
      $('p').querySelector('.ring').style.opacity = .35 + beat * .65;
      for (const light of document.querySelectorAll('.pulse')) light.style.opacity = .05 + beat * .95;
    };
    ear = { stream, audio, timer: setInterval(draw, 33), quick: setInterval(listenForHits, 15) };
    if (!wantsEar()) stopListening();
  } catch (e) { console.log('visualiser', e.message); }
  opening = false;
}
function stopListening() {
  if (!ear) return;
  clearInterval(ear.timer); clearInterval(ear.quick); ear.stream.getTracks().forEach(t => t.stop()); ear.audio.close(); ear = null;
  document.body.classList.remove('live');
  $('p').querySelector('.ring').style.opacity = '';
  for (const light of document.querySelectorAll('.pulse')) light.style.opacity = '';
}
const tend = () => { if (wantsEar()) { if (!ear && !opening && !deaf) listenNow(); } else stopListening(); };
new MutationObserver(tend).observe(document.body, { attributes: true, attributeFilter: ['class'] });
new MutationObserver(tend).observe($('art'), { attributes: true, attributeFilter: ['class'] });
document.head.insertAdjacentHTML('beforeend', '<style>body.live #viz b{animation:none;transition:transform 60ms linear}</style>');

// ---- Heart: keep the current song for later ----
const heart = on => {
  $('like').innerHTML = svg('M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z');
  $('like').classList.toggle('on', on);
  $('like').querySelector('path').style.fill = on ? 'currentColor' : 'none';
  $('like').title = on ? 'Remove from hearted songs' : 'Heart this song';
  $('like').setAttribute('aria-label', $('like').title);
};
heart(false);
// Your hearted songs, newest first. Kept here, so it works for Apple Music and YT Music alike.
let myHearts = [];
try { myHearts = JSON.parse(localStorage.hearts || 'null') || pins.filter(p => p.type === 'song' && p.src === 'youtube'); } catch (e) {}
const sameHeart = (h, s) => h.id === s.id || (h.src === s.src && h.title === s.title && h.artist === s.artist);
const isHearted = s => !!s && myHearts.some(h => sameHeart(h, s));
function setHeart(s, on) {
  myHearts = myHearts.filter(h => !sameHeart(h, s));
  if (on) myHearts.unshift({ id: s.id, title: s.title, artist: s.artist, art: s.art || '', src: s.src, local: s.local });
  localStorage.hearts = JSON.stringify(myHearts);
  heart(on);
}
const playingSong = async () => onYT() ? list[at] : (await desk.music('now'))?.item;
$('like').onclick = async () => {
  const s = await playingSong();
  if (!s) return say('Play a song first.');
  const on = !isHearted(s);
  setHeart(s, on);
  if (onYT()) {
    if (isPinned(s, 'song') !== on) togglePin(s, 'song');
    return say(on ? 'Added to your hearted songs' : 'Removed from your hearted songs');
  }
  if (!on) return say('Removed from your hearted songs. It stays in your Apple Music library.');
  const r = await desk.music('love');
  if (r && r.error) return say(`Hearted here. ${r.error}`);
  say('Added to your hearted songs'); loading = null; loadLibrary();
};
let hearing_ = '';
setInterval(async () => {
  const key = `${onYT()}|${$('name').textContent}`;
  if (key === hearing_) return;
  hearing_ = key;
  heart(false);
  const s = await playingSong();
  if (key !== hearing_) return;
  if (s) heart(isHearted(s)); else hearing_ = '';
}, 1500);
document.head.insertAdjacentHTML('beforeend', '<style>#like{display:grid!important}#p.p{width:700px}@media(max-width:720px){#p.p{width:100%}}#p:not([style*=left]){left:calc(50% - 350px)}</style>');

// The same bars along the bottom of the small card
$('toast').insertAdjacentHTML('beforeend', `<div id="tviz" aria-hidden="true">${'<b></b>'.repeat(14)}</div>`);
[...$('tviz').children].forEach((bar, i) => { bar.style.animationDuration = `${.55 + (i * 7 % 11) / 14}s`; bar.style.animationDelay = `-${(i * 5 % 13) / 10}s`; });
document.head.insertAdjacentHTML('beforeend', `<style>
#tviz{display:none;position:absolute;left:20px;right:20px;bottom:2px;height:11px;gap:3px;align-items:flex-end;pointer-events:none}
#tviz b{flex:1;height:100%;border-radius:3px 3px 0 0;background:linear-gradient(var(--b),var(--a));transform-origin:bottom;animation:bounce ease-in-out infinite alternate}
body.viz #tviz{display:flex}#toast.show>#tviz{opacity:.75}body.live #tviz b{animation:none;transition:transform 60ms linear}
body.game #tviz{display:none}</style>`);

// Pulsing lights around the player and the card. The bars are optional.
for (const id of ['p', 'toast']) $(id).insertAdjacentHTML('beforeend', '<div class="pulse" aria-hidden="true"></div>');
const showBars = () => document.body.classList.toggle('nobars', !$('bars').checked);
$('bars').checked = localStorage.bars !== 'off';
$('bars').onchange = e => { localStorage.bars = e.target.checked ? 'on' : 'off'; showBars(); };
showBars();
document.head.insertAdjacentHTML('beforeend', `<style>
.pulse{display:none;position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  box-shadow:0 0 0 2px color-mix(in srgb,var(--a) 55%,#fff),0 0 12px 2px var(--a),0 0 24px 2px color-mix(in srgb,var(--a) 35%,transparent),inset 0 0 18px -8px var(--b)}
body.viz .pulse{display:block;animation:throb .6s ease-in-out infinite alternate}
body.viz.live .pulse{animation:none}
#toast>.pulse{opacity:0}body.viz #toast.show>.pulse{opacity:.6}
body.viz #p.off>.pulse,body.viz #toast:not(.show)>.pulse,body.game .pulse{display:none}
body.nobars #viz,body.nobars #tviz{display:none}
@keyframes throb{from{opacity:.1}to{opacity:1}}</style>`);

// One button for tucking the player away is enough
$('small').remove();
// Click the cover to open the album it's from
$('art').style.cursor = 'pointer';
$('art').title = 'Open album. Right-click for more.';

// Start with Windows. Windows holds the setting, so the box shows what will really happen.
$('looks').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="boot"> Start when my PC starts</label>');
desk.startup?.().then(on => $('boot').checked = on);
$('boot').onchange = async e => {
  const wanted = e.target.checked, on = await desk.startup(wanted);
  e.target.checked = on;
  say(on !== wanted ? 'Windows didn’t accept that change.' : on ? 'Neon Player will start with your PC' : 'Neon Player won’t start with your PC');
};

// Nothing left on screen? Tuck the whole window into the tray until something needs showing.
let away = false, going = null;
function checkScreen() {
  if (!$('p').classList.contains('off') || $('toast').classList.contains('show') || !$('award').hidden) {
    clearTimeout(going); going = null;
    if (away) desk.away?.(away = false);
  } else if (!away && !going) {
    // give the closing animation time to finish
    going = setTimeout(() => { going = null; desk.away?.(away = true); }, 1500);
  }
}
for (const id of ['p', 'toast', 'award']) new MutationObserver(checkScreen).observe($(id), { attributes: true, attributeFilter: ['class', 'hidden'] });

// Try the celebration from Settings without earning anything
$('looks').insertAdjacentHTML('beforeend', '<button type="button" class="btn" id="testaward">Test achievement pop-up</button>');
$('testaward').onclick = () => {
  if (unlocked) return say('Lock the player first.');
  if ($('award').hidden) celebrate({ label: 'Achievement unlocked', title: 'Test pilot', sub: 'This is what earning one looks like', icon: 'star' });
};

// After copying new files in, this restarts the app so they take effect
$('looks').insertAdjacentHTML('beforeend', '<button type="button" class="btn" id="update">Apply update (restarts the player)</button>');
$('update').onclick = () => { say('Restarting…'); $('update').disabled = true; desk.restart(); };
document.head.insertAdjacentHTML('beforeend', `<style>#award span{white-space:pre-line;overflow-wrap:anywhere}
.trophies small{display:block;margin:0 0 6px;font-size:10px;font-weight:700;color:var(--b);overflow-wrap:anywhere}</style>`);
document.head.insertAdjacentHTML('beforeend', `<style>
.ranges{display:flex;flex-wrap:wrap;gap:6px}
.ranges button,.stats .more{padding:6px 14px;border-radius:20px;border:1px solid color-mix(in srgb,var(--a) 45%,transparent);font-size:12px}
.ranges button.on,.ranges button.on:hover{background:var(--b);color:var(--bg)}
.stats .more{display:block;margin:8px auto 0}
.stats .tap{cursor:pointer;transition:scale .15s,filter .15s,background-color .15s}
.stats .tap:hover,.stats .tap:focus-visible{filter:brightness(1.25)}.stats .tap:active{scale:.98}
.stats .rank{border-radius:10px;padding:5px 6px}.stats .rank:hover{background:#ffffff14}
.week .on .track{outline:2px solid var(--b)}.week .on span{opacity:1;font-weight:700}
.hours{display:flex;align-items:flex-end;gap:2px;height:56px}.hours>div{flex:1;height:100%;display:flex;align-items:flex-end}
.hours u{display:block;width:100%;border-radius:2px;background:linear-gradient(var(--b),var(--a))}.hours>div:hover u{filter:brightness(1.5)}</style>`);
document.head.insertAdjacentHTML('beforeend', '<style>.trophies em{display:block;margin:0 0 6px;font-style:normal;font-size:10px;opacity:.6}</style>');
