// The setting for showing your song on Discord, and telling the main process what's playing
(() => {
  const card = $('announce').closest('label').parentElement;
  card.insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="rpc"> Show my song on Discord</label><small class="hint" id="rpcstate"></small>');
  const on = $('rpc');
  on.checked = localStorage.rpc === 'on';
  const seconds = id => $(id).textContent.split(':').reduce((n, part) => n * 60 + +part, 0) || 0;
  let last = null;
  function look(force) {
    let song = null;
    if (on.checked && $('art').classList.contains('playing')) {
      const start = Date.now() - seconds('now') * 1000, length = seconds('dur');
      song = { title: $('name').textContent, artist: $('by').textContent, start, end: length ? start + length * 1000 : 0,
        art: $('art').style.background.match(/url\("?([^")]+)/)?.[1] || '' };
    }
    // the clock only moves in whole seconds, so small drifts aren't news; a skip within the song is
    const same = last && !force && (song ? last.song && last.song.title === song.title && last.song.artist === song.artist && last.song.art === song.art
      && last.song.end > 0 === song.end > 0 && Math.abs(last.song.start - song.start) < 3000 : !last.song);
    if (same) return;
    last = { on: on.checked, song };
    desk.presence?.(last);
  }
  desk.onPresence?.(text => { $('rpcstate').textContent = on.checked ? text : ''; });
  on.onchange = () => { localStorage.rpc = on.checked ? 'on' : 'off'; $('rpcstate').textContent = ''; look(true); };
  setInterval(look, 1000);
  look(true);
  document.head.insertAdjacentHTML('beforeend', '<style>#rpcstate:empty{display:none}</style>');
})();
