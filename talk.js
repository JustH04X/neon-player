// Lower the music while someone is talking on Discord or TeamSpeak
let talkDuck = 1;
(() => {
  const card = $('announce').closest('label').parentElement;
  card.insertAdjacentHTML('beforeend', `<label><input type="checkbox" id="talk"> Lower music when others talk</label>
<label class="talkset"><span>Lower by</span><input type="range" id="talkdrop" min="10" max="100" aria-label="How much to lower the music"><em></em></label>
<label class="talkset"><span>Sensitivity</span><input type="range" id="talksense" min="0" max="100" aria-label="How easily voices set it off"><em></em></label>
<small class="hint" id="talkstate"></small>`);
  const on = $('talk'), drop = $('talkdrop'), sense = $('talksense');
  on.checked = localStorage.talk === 'on';
  drop.value = localStorage.talkdrop ?? 70; sense.value = localStorage.talksense ?? 60;
  let loud = 0, until = 0, running = false;
  const apply = level => {
    if (level === talkDuck) return;
    talkDuck = level;
    if (!onYT()) desk.music('mix', { on: $('fade').checked, vol: $('vol').value / 100 * duck * talkDuck });
  };
  const note = text => { if ($('talkstate').textContent !== text) $('talkstate').textContent = text; };
  function show() {
    drop.nextElementSibling.textContent = `${drop.value}%`;
    sense.nextElementSibling.textContent = `${sense.value}%`;
    for (const el of card.querySelectorAll('.talkset')) el.hidden = !on.checked;
    if (running !== on.checked) {
      running = on.checked; desk.talk?.(running);
      note(running ? 'Starting…' : ''); if (!running) apply(1);
    }
  }
  desk.onVoice?.(line => {
    if (!on.checked) return;
    if (line.startsWith('!')) { apply(1); return note(line.slice(1)); }
    const now = Date.now(), peak = parseFloat(line) || 0;
    // the more sensitive, the quieter a voice can be
    loud = peak > .005 + .2 * (1 - sense.value / 100) ** 2 ? loud + 1 : 0;
    // two readings in a row, so a single click doesn't count, then a moment's grace between words
    if (loud >= 2) until = now + 900;
    apply(now < until ? 1 - drop.value / 100 : 1);
    note(line === '-' ? 'Waiting for Discord or TeamSpeak to make a sound.' : now < until ? 'Someone’s talking, music lowered.' : 'Listening for voices.');
  });
  on.onchange = () => { localStorage.talk = on.checked ? 'on' : 'off'; show(); };
  drop.oninput = () => { localStorage.talkdrop = drop.value; show(); };
  sense.oninput = () => { localStorage.talksense = sense.value; show(); };
  show();
  document.head.insertAdjacentHTML('beforeend', '<style>.talkset[hidden]{display:none!important}.talkset em{font-style:normal;font-size:11px;opacity:.7;min-width:34px;text-align:right}#talkstate:empty{display:none}</style>');
})();
