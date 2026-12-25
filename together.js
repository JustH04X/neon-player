// The Listen together button: makes a room, and plays along with whoever opens its link.
(() => {
  const PAGE = 'https://justh04x.github.io/neon-player/';
  document.body.insertAdjacentHTML('beforeend', `<div id="roompanel" role="dialog" aria-label="Listen together" hidden>
<b>Listen together</b><small>Send your friend this link. They open it, connect Spotify and keep the tab open.</small>
<div class="row"><input class="field" id="roomlink" readonly aria-label="Room link"><button type="button" class="btn" id="roomcopy">Copy</button></div>
<p id="roomwho" role="status">Nobody else is here yet.</p><p id="roomsays" role="status"></p>
<div class="row"><button type="button" class="btn" id="roomleave">Leave room</button><button type="button" class="btn" id="roomnew">New link</button><button type="button" class="btn" id="roomhide">Hide</button></div></div>`);
  const seconds = id => String($(id).textContent).split(':').reduce((n, p) => n * 60 + +p, 0) || 0;
  let room = null, code = localStorage.room || Room.newCode();
  const adapter = {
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
  async function enter() {
    $('roompanel').hidden = false;
    localStorage.room = code;
    $('roomlink').value = `${PAGE}#${code}`;
    if (room) return;
    $('roomsays').textContent = 'Opening the room…';
    room = await Room.join({ code, host: true, name: 'Neon Player', adapter,
      onStatus: text => $('roomsays').textContent = text,
      onPeople: names => { $('roomwho').textContent = names.length ? `Here with you: ${names.join(', ')}` : 'Nobody else is here yet.'; document.body.classList.toggle('together', names.length > 0); } });
  }
  const leave = () => { room?.leave(); room = null; document.body.classList.remove('together'); $('roomwho').textContent = 'Nobody else is here yet.'; $('roompanel').hidden = true; };
  window.listenTogether = enter;
  // lives in the “...” menu
  const row = make('div', 'mi'), btn = make('button');
  btn.id = 'roombtn'; btn.type = 'button'; btn.title = 'Listen together'; btn.setAttribute('aria-label', 'Listen together');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 4.8a3.5 3.5 0 010 6.4M18 14.5c1.9.9 3 2.9 3 5.5"/></svg>';
  row.append(btn, make('span', '', 'Listen together'));
  row.onclick = () => { shutMore(); enter(); };
  moreMenu.append(row);
  $('roomhide').onclick = () => $('roompanel').hidden = true;
  $('roomleave').onclick = leave;
  $('roomnew').onclick = () => { leave(); code = Room.newCode(); enter(); };
  $('roomcopy').onclick = () => { $('roomlink').select(); document.execCommand('copy'); say('Room link copied'); };
  addEventListener('beforeunload', () => room?.leave());
  document.head.insertAdjacentHTML('beforeend', `<style>
#roompanel{position:fixed;left:50%;top:50%;translate:-50% -50%;z-index:70;width:380px;display:grid;gap:10px;padding:18px;border-radius:20px;background:#17101ff5;border:1px solid var(--a);box-shadow:0 0 30px color-mix(in srgb,var(--a) 50%,transparent);color:#fff}
#roompanel[hidden]{display:none}#roompanel b{font-size:16px}#roompanel small{opacity:.75}#roompanel p{margin:0;font-size:13px;min-height:16px}
#roompanel .row{display:flex;gap:8px}#roompanel .btn{padding:8px 12px;border-radius:12px;background:#ffffff14;border:1px solid #ffffff28;font-size:13px;white-space:nowrap}#roompanel .btn:hover{background:var(--a)}.together #morebtn{color:var(--b);filter:drop-shadow(0 0 4px var(--b))}#roompanel .field{flex:1;min-width:0;font-size:12px}</style>`);
})();
