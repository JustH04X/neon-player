// Music journal: a calendar of what you played, each day shown in the cover of its most-played song
let journalMonth = null, journalDay = '';
function songsOn(day) {
  return Object.values(stats).map(s => ({ s, secs: s.log?.[day]?.[0] || 0, plays: s.log?.[day]?.[1] || 0 }))
    .filter(x => x.secs).sort((a, b) => b.secs - a.secs);
}
function showJournal() {
  openPanel();
  const today = new Date();
  journalMonth = journalMonth || new Date(today.getFullYear(), today.getMonth(), 1);
  journalDay = journalDay || dayKey(today);
  drawJournal(panel('journal'));
}
function drawJournal(page) {
  const keep = $('grid').scrollTop, y = journalMonth.getFullYear(), m = journalMonth.getMonth(), today = new Date();
  page.textContent = '';
  const head = node('div', 'jhead');
  const turn = (label, text, by, off) => {
    const b = button('jturn', text, () => { journalMonth = new Date(y, m + by, 1); journalDay = ''; drawJournal(page); });
    b.setAttribute('aria-label', label); b.disabled = off; return b;
  };
  head.append(turn('Month before', '‹', -1), node('b', '', journalMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })),
    turn('Month after', '›', 1, y === today.getFullYear() && m === today.getMonth()));
  const grid = node('div', 'jgrid');
  for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) grid.append(node('small', '', d));
  for (let i = (new Date(y, m, 1).getDay() + 6) % 7; i > 0; i--) grid.append(node('span'));
  let total = 0, days = 0;
  for (let n = 1; n <= new Date(y, m + 1, 0).getDate(); n++) {
    const day = dayKey(new Date(y, m, n)), played = songsOn(day), secs = played.reduce((t, x) => t + x.secs, 0);
    const cell = button('jday', String(n), () => { journalDay = day; drawJournal(page); });
    if (secs) {
      total += secs; days++;
      cell.classList.add('had');
      const art = played.find(x => x.s.art)?.s.art;
      if (art) cell.style.backgroundImage = `linear-gradient(#0003,#0006), url("${art.replace(/"/g, '%22')}")`;
    }
    cell.classList.toggle('sel', day === journalDay);
    cell.classList.toggle('now', day === dayKey(today));
    cell.setAttribute('aria-label', `${n}, ${secs ? span(secs) + ' listened' : 'nothing played'}`);
    grid.append(cell);
  }
  page.append(head, node('small', 'hint', days ? `${span(total)} across ${days} ${days === 1 ? 'day' : 'days'}` : 'Nothing recorded this month.'), grid);

  const played = journalDay ? songsOn(journalDay) : [];
  if (journalDay) {
    const [yy, mm, dd] = journalDay.split('-').map(Number);
    const secs = played.reduce((t, x) => t + x.secs, 0);
    page.append(node('h2', '', new Date(yy, mm - 1, dd).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })));
    if (!played.length) page.append(node('small', 'hint', 'Nothing played that day. Songs count once you’ve heard them here.'));
    else {
      const artists = new Set(played.map(x => x.s.artist)).size;
      page.append(node('small', 'hint', `${span(secs)} · ${played.length} ${played.length === 1 ? 'song' : 'songs'} · ${artists} ${artists === 1 ? 'artist' : 'artists'}`),
        button('go2', 'Play this day', () => playMix(played.map(x => x.s))));
    }
    for (const x of played) {
      const row = button('pick', '', () => playStat(x.s)), words = node('span', 'words');
      words.append(node('b', '', x.s.title), node('small', '', `${x.s.artist} · ${x.secs < 60 ? x.secs + 's' : span(x.secs)}`));
      row.append(cover(x.s.art, x.s.title, ''), words); page.append(row);
    }
  }
  $('grid').scrollTop = keep;
}
$('statsbtn').insertAdjacentHTML('afterend', '<button id="journalbtn">Journal</button>');
$('journalbtn').onclick = () => { $('settings').hidden = true; journalMonth = null; journalDay = ''; showJournal(); };

document.head.insertAdjacentHTML('beforeend', `<style>
#journalbtn{border:1px solid color-mix(in srgb,var(--a) 45%,transparent);border-radius:20px;padding:6px 14px}
.journal{grid-column:1/-1;display:flex;flex-direction:column;gap:8px;padding:0 6px}
.journal h2{margin:8px 0 0;font-size:14px}
.jhead{display:flex;align-items:center;justify-content:space-between}.jhead b{font-size:15px}
.jturn{font-size:20px;width:32px;height:32px;border-radius:50%;padding:0;line-height:1}.jturn:disabled{opacity:.25;cursor:default}
.jgrid{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}
.jgrid>small{text-align:center;font-size:10px;opacity:.6}
.jgrid .jday{aspect-ratio:1;border-radius:11px;background:#ffffff0d center/cover;font-size:12px;font-weight:700;padding:0;border:2px solid transparent;text-shadow:0 1px 3px #000}
.jgrid .jday.had{background-color:color-mix(in srgb,var(--a) 55%,transparent)}.jgrid .jday:not(.had){opacity:.5}
.jgrid .jday.now{border-color:#ffffff70}.jgrid .jday.sel{border-color:var(--b);opacity:1;box-shadow:0 0 12px color-mix(in srgb,var(--b) 60%,transparent)}
.journal .go2{background:var(--b);color:var(--bg);font-weight:700;border-radius:20px;padding:7px 14px;font-size:12px}
.journal .pick{text-align:left;width:100%}.journal .pick:hover{background:#ffffff1f}</style>`);
