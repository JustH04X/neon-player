// Listen together: create a room in the app and share its code, or join a friend's with theirs.
(() => {
  const PAGE = 'https://justh04x.github.io/neon-player/';
  document.body.insertAdjacentHTML('beforeend', '<div id="roompanel" role="dialog" aria-label="Listen together" hidden></div>');
  $('p').querySelector('.bar .t').insertAdjacentHTML('afterend', '<button type="button" id="roomchip" hidden></button>');
  const panel = $('roompanel');
  const seconds = id => String($(id).textContent).split(':').reduce((n, p) => n * 60 + +p, 0) || 0;
  let room = null, code = '', hosting = false, people = [], note = '';
  const adapter = {
    service: () => onYT() ? 'YouTube Music' : 'Apple Music',
    async read() {
      const title = $('name').textContent, artist = $('by').textContent;
      if (!title || title === 'Nothing playing') return null;
      return { title, artist, playing: $('art').classList.contains('playing'), pos: seconds('now'), dur: seconds('dur') };
    },
    async load(song) {
      const found = await matchByName(song);
      if (!found) return false;
      choose(found.from);
      await found.play();
      return true;
    },
    async setPlaying(on) { if ($('art').classList.contains('playing') !== on) $('play').click(); },
    async seek(pos) {
      const length = seconds('dur');
      if (!length) return;
      $('pos').value = Math.min(1000, pos / length * 1000);
      $('pos').onchange({ target: $('pos') });
      $('now').textContent = fmt(pos);
    }
  };
  const nick = () => (localStorage.nick || '').trim() || 'Neon Player';
  const person = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="12" cy="7.500" r="4.500"/><path d="M3.500 21c0-4.700 3.800-7.500 8.500-7.500s8.500 2.800 8.500 7.500z"/></svg>';
  const item = (label, fn, cls = '') => { const b = make('button', `item ${cls}`, label); b.type = 'button'; b.onclick = fn; return b; };
  const copy = (text, what) => {
    const box = make('textarea'); box.value = text; document.body.append(box); box.select(); document.execCommand('copy'); box.remove(); say(`${what} copied`);
  };
  function draw() {
    const chip = $('roomchip');
    chip.hidden = !room; chip.innerHTML = `${person}<span>${people.length + 1}</span>`;
    chip.title = chip.ariaLabel = `Listening together: ${people.length + 1} in the room`;
    document.body.classList.toggle('together', !!room && people.length > 0);
    if (panel.hidden) return;
    panel.textContent = '';
    if (room) {
      const list = make('ul');
      for (const x of [{ name: `${nick()} (you)`, service: adapter.service(), host: hosting }, ...people]) {
        const row = make('li'), dot = make('i');
        dot.dataset.s = x.service.split(' ')[0]; dot.title = x.service;
        const words = make('span'); words.append(make('b', '', x.host ? `${x.name} · Host` : x.name), make('small', '', x.service));
        row.append(dot, words); list.append(row);
      }
      panel.append(list, item('Copy the code', () => copy(Room.showCode(code), 'Room code')), item('Copy a link for Spotify friends', () => copy(`${PAGE}#${code}`, 'Link')),
        item(hosting ? 'Close the room' : 'Leave the room', () => leave(true), 'end'));
    } else {
      const name = make('input', 'field'); name.value = localStorage.nick || ''; name.placeholder = 'Your name'; name.maxLength = 24; name.setAttribute('aria-label', 'Your name');
      name.oninput = () => localStorage.nick = name.value;
      panel.append(make('b', 'title', 'Listen together'), name, item('Create a room', () => enter(Room.newCode(), true)));
      panel.append(item('Join with a code', askCode));
    }
    const says = make('p', '', note); says.setAttribute('role', 'status'); panel.append(says);
    place_();
  }
  // under the player, or above it when the player sits low
  function place_() {
    const r = $('p').classList.contains('off') ? { left: innerWidth / 2 - 130, width: 260, top: 80, bottom: 80 } : $('p').getBoundingClientRect();
    const w = panel.offsetWidth, h = panel.offsetHeight;
    panel.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + 70))}px`;
    panel.style.top = `${Math.max(8, r.bottom + 8 + h > innerHeight ? r.top - h - 8 : r.bottom + 8)}px`;
  }
  async function enter(wanted, asHost) {
    leave();
    code = wanted; hosting = asHost; people = []; note = asHost ? 'Room made. Copy the code and send it over.' : 'Joining…';
    const mine = Room.join({ code, host: asHost, name: nick(), adapter,
      onStatus: text => { note = text; const says = panel.querySelector('[role=status]'); if (says) says.textContent = text; },
      onPeople: list => { people = list; draw(); },
      onClosed: () => { leave(); say('The host closed the room.'); } });
    room = await mine;
    draw();
  }
  function leave(close) { room?.leave(close); room = null; people = []; note = ''; draw(); if (close) show_(false); }
  const show_ = open => { panel.hidden = !open; if (open) { stopAsking(); draw(); } };
  // joining: the code goes where you'd normally search, as in any search box
  const hint = 'Paste the code of the room, like K7P2-M9QX-4TRW, then press Enter. Escape to go back.';
  document.querySelector('.find').insertAdjacentHTML('beforebegin', `<div id="joinrow"><input id="roomcode" placeholder="Room code" aria-label="Room code" autocomplete="off" spellcheck="false"><p role="status"></p></div>`);
  const codeBox = $('roomcode'), codeSays = $('joinrow').querySelector('p');
  function askCode() {
    show_(false); $('settings').hidden = true; mini(false);
    $('p').classList.add('joining'); codeBox.value = ''; codeSays.textContent = hint;
    setTimeout(() => codeBox.focus(), 350);
  }
  const stopAsking = () => $('p').classList.remove('joining');
  codeBox.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Escape') return stopAsking();
    if (e.key !== 'Enter') return;
    const found = Room.tidyCode(codeBox.value);
    if (!found) return codeSays.textContent = 'That isn’t a room code. Copy the whole thing.';
    stopAsking(); mini(true); enter(found, false); show_(true);
  };
  for (const id of ['fold', 'gear']) $(id).addEventListener('click', stopAsking);
  new MutationObserver(() => { if ($('p').classList.contains('joining') && ($('p').classList.contains('min') || $('p').classList.contains('off'))) stopAsking(); })
    .observe($('p'), { attributes: true, attributeFilter: ['class'] });
  new ResizeObserver(() => { if (!panel.hidden) place_(); }).observe($('p'));
  window.listenTogether = () => show_(true);
  $('roomchip').onclick = () => show_(panel.hidden);
  addEventListener('pointerdown', e => { if (!panel.hidden && !e.target.closest('#roompanel,#roomchip,.more')) show_(false); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) show_(false); }, true);
  addEventListener('beforeunload', () => room?.leave(hosting));
  // lives in the “...” menu
  const row = make('div', 'mi'), btn = make('button');
  btn.id = 'roombtn'; btn.type = 'button'; btn.title = 'Listen together'; btn.setAttribute('aria-label', 'Listen together');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 4.8a3.5 3.5 0 010 6.4M18 14.5c1.9.9 3 2.9 3 5.5"/></svg>';
  row.append(btn, make('span', '', 'Listen together'));
  row.onclick = () => { shutMore(); show_(true); };
  moreMenu.append(row);
  document.head.insertAdjacentHTML('beforeend', `<style>
#roompanel{position:fixed;z-index:70;width:260px;display:grid;gap:4px;padding:10px;border-radius:18px;background:#17101ff7;border:1px solid var(--a);box-shadow:0 0 26px color-mix(in srgb,var(--a) 45%,transparent);color:#fff;font-size:13px}
#roompanel[hidden]{display:none}#roompanel .title{font-size:14px;padding:2px 8px}
#roompanel .field{width:100%;padding:8px 10px;border-radius:10px;font-size:13px}
#roompanel .item{width:100%;text-align:left;padding:9px 10px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer}
#roompanel .item:hover,#roompanel .item:focus-visible{background:color-mix(in srgb,var(--a) 28%,transparent)}
#roompanel .end{color:#ff9bab}
#roompanel ul{list-style:none;margin:0 0 4px;padding:0 0 6px;border-bottom:1px solid #ffffff1f}
#roompanel li{display:flex;align-items:center;gap:10px;padding:5px 8px}
#roompanel li i{width:12px;height:12px;border-radius:50%;flex:none;background:#999}
#roompanel li i[data-s=Apple]{background:#fa4a6c}#roompanel li i[data-s=Spotify]{background:#1ed760}#roompanel li i[data-s=YouTube]{background:#ff3b30}
#roompanel li span{display:grid}#roompanel li small{opacity:.65;font-size:11px}
#roompanel p{margin:2px 8px 0;font-size:12px;opacity:.75}#roompanel p:empty{display:none}
#joinrow{display:none;padding:6px 14px 14px}#p.joining #joinrow{display:block}
#roomcode{width:100%;background:none;border:0;border-bottom:1px solid #ffffff2b;color:inherit;font:700 22px Figtree,sans-serif;padding:8px 2px;text-transform:uppercase}
#roomcode:focus{outline:none;border-color:var(--b)}#joinrow p{margin:12px 2px 0;opacity:.8}
#p.joining :is(.find,#past,#libtoggle,#pinhead,#pins,#head,#grid,#hubtabs){display:none!important}
#p #roomchip{width:auto;display:flex;align-items:center;gap:5px;height:28px;padding:0 10px;margin-right:4px;border-radius:14px;background:#ffffff1f;font-size:12px;font-weight:700;flex:none}
#p #roomchip[hidden]{display:none}.together #morebtn{color:var(--b);filter:drop-shadow(0 0 4px var(--b))}</style>`);
})();
