// A tidier settings page: four tabs. The controls are moved, not remade, so they work as before.
(() => {
  const el = (tag, cls, text) => make(tag, cls, text);
  const tabs = el('div', 'stabs'), panes = {};
  tabs.setAttribute('role', 'tablist');
  const open = name => {
    for (const [key, p] of Object.entries(panes)) {
      p.pane.hidden = key !== name; p.tab.setAttribute('aria-selected', key === name);
    }
    localStorage.settingsTab = name; $('settings').scrollTop = 0;
  };
  const row = id => $(id).closest('label');
  const card = (title, items) => {
    const box = el('section', 'card');
    if (title) box.append(el('h3', '', title));
    box.append(...items);
    return box;
  };
  const pane = (name, ...cards) => {
    const tab = el('button', '', name), box = el('div', 'pane');
    tab.type = 'button'; tab.setAttribute('role', 'tab'); tab.onclick = () => open(name);
    box.append(...cards); tabs.append(tab); panes[name] = { tab, pane: box };
  };
  const rows = ids => ids.map(row);
  const buttons = ids => { const r = el('div', 'row'); r.append(...ids.map($)); for (const b of r.children) b.classList.add('btn'); return r; };
  const credit = [...$('settings').querySelectorAll('p')].find(p => p.textContent.startsWith('made by'));
  const mover = [...$('tools').children].find(b => b.textContent === 'Playlist mover');
  mover.id = 'moverbtn';
  const actions = buttons(['lock', 'dock', 'signin', 'reload', 'moverbtn']);

  // Look for a newer version first, then ask before installing it
  function github() {
    const input = el('input', 'field'), go = el('button', 'btn', 'Check for updates'), status = el('small', 'hint');
    input.placeholder = 'yourname/neon-player'; input.setAttribute('aria-label', 'GitHub page'); go.type = 'button';
    input.value = localStorage.repo || '';
    desk.updateRepo?.().then(r => input.value = input.value || r || '');
    let found = null;
    input.oninput = () => { localStorage.repo = input.value.trim(); found = null; go.textContent = 'Check for updates'; status.textContent = ''; };
    go.onclick = async () => {
      go.disabled = true;
      if (!found) {
        status.textContent = 'Checking GitHub…';
        const r = await desk.updateCheck(input.value);
        if (r.error) status.textContent = r.error;
        else if (r.current) status.textContent = 'You have the latest version.';
        else {
          found = r; go.textContent = 'Install and restart';
          status.textContent = `New version: “${r.note}”, ${new Date(r.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`;
        }
      } else {
        status.textContent = 'Downloading…';
        const r = await desk.updateApply(input.value, found.sha);
        if (r.error) { status.textContent = r.error; found = null; go.textContent = 'Check for updates'; }
        else if (r.reinstall) { status.textContent = 'Updated. This one needs extra parts: close the player and run run.bat again.'; return; }
        else { status.textContent = 'Updated. Restarting…'; return desk.restart(); }
      }
      go.disabled = false;
    };
    return [input, go, status];
  }

  pane('Look',
    card('Theme', [$('themes')]),
    card('', [...rows(['sat', 'solid', 'glow']), row('vinyl')]),
    card('Visualiser', rows(['vis', 'bars', 'hears'])));
  pane('Player',
    card('Window', rows(['idle', 'leave', 'mouse', 'boot', 'game'])),
    card('Music', rows(['fade', 'announce', 'popups'])));
  pane('Keys', card('', [$('keys'), $('note')]));
  pane('More',
    card('Window and account', [actions]),
    card('Updates from GitHub', github()),
    card('App', [buttons(['update', 'testaward'])]));

  $('settings').textContent = '';
  $('settings').append(tabs, ...Object.values(panes).map(p => p.pane), credit);
  open(panes[localStorage.settingsTab] ? localStorage.settingsTab : 'Look');
})();

document.head.insertAdjacentHTML('beforeend', `<style>
#settings{gap:10px;align-content:start}
.stabs{display:flex;gap:4px;padding:4px;border-radius:14px;background:#0004;position:sticky;top:0;z-index:2;backdrop-filter:blur(12px)}
.stabs button{flex:1;padding:7px 0;border-radius:10px;font-size:12px;font-weight:700;opacity:.7}
.stabs button[aria-selected=true]{background:var(--b);color:var(--bg);opacity:1}
.pane{display:grid;gap:10px}.pane[hidden]{display:none}
.card{display:grid;gap:2px;padding:10px 12px;border-radius:16px;background:#ffffff0d;border:1px solid #ffffff14}
.card h3{margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--b)}
#settings .card label{display:flex;align-items:center;gap:12px;min-height:32px;font-size:13px}
#settings .card label span{width:110px;flex:none}
#settings .card input[type=range]{flex:1}
#settings .card select{margin-left:auto;background:var(--bg);color:inherit}
/* tick boxes become switches, on the right */
#settings .card input[type=checkbox]{appearance:none;-webkit-appearance:none;order:2;margin:0 0 0 auto;flex:none;width:34px;height:20px;border-radius:20px;background:#ffffff26;position:relative;cursor:pointer;transition:background .2s}
#settings .card input[type=checkbox]::after{content:'';position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:#fff;transition:translate .2s}
#settings .card input[type=checkbox]:checked{background:var(--a)}
#settings .card input[type=checkbox]:checked::after{translate:14px 0}
#settings .card .row{display:flex;flex-wrap:wrap;gap:8px;padding:2px 0}
#settings #themes{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px}
#settings #themes .sw{justify-content:flex-start;padding:6px 10px;font-size:12px;white-space:nowrap}
#keys .key{min-height:32px;font-size:13px}#note{font-size:11px;opacity:.6;margin-top:6px}
/* room on the main bar for the full screen button */
#p .bar{gap:2px}
</style>`);
