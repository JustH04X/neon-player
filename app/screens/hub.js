// DJ, Stats and Journal have their own tab, opened from the bar, so search stays just search
$('fold').insertAdjacentHTML('beforebegin', `<button id="hubbtn" aria-label="DJ, stats and journal" title="DJ, stats and journal">${svg('M5 20V11M12 20V4M19 20v-6')}</button>`);
$('djbtn').closest('#body > div').insertAdjacentHTML('afterbegin', '<div id="hubtabs" role="group" aria-label="DJ, stats and journal"></div>');
const hubTabs = ['djbtn', 'statsbtn', 'journalbtn'];
for (const id of hubTabs) $('hubtabs').append($(id));
const inHub = () => $('p').classList.contains('hub');
function leaveHub() {
  if (!inHub()) return;
  $('p').classList.remove('hub');
  recent();
}
const pickTab = id => { for (const t of hubTabs) $(t).classList.toggle('sel', t === id); localStorage.hubTab = id; };
$('hubtabs').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && hubTabs.includes(b.id)) { showLibrary(); pickTab(b.id); }
}, true);
$('hubbtn').onclick = () => {
  if (inHub() && !$('p').classList.contains('min')) return mini(true);
  $('p').classList.add('hub');
  $('settings').hidden = true; stopRecording(); mini(false);
  $(hubTabs.includes(localStorage.hubTab) ? localStorage.hubTab : 'djbtn').click();
};
// the magnifier goes back to search rather than closing the player
const searchButton = $('fold').onclick;
$('fold').onclick = () => {
  if (inHub() && !$('p').classList.contains('min')) { leaveHub(); return $('q').focus(); }
  leaveHub(); searchButton();
};
desk.onAction(a => { if (a === 'search') leaveHub(); });
new MutationObserver(() => { if ($('p').classList.contains('min')) leaveHub(); }).observe($('p'), { attributes: true, attributeFilter: ['class'] });

document.head.insertAdjacentHTML('beforeend', `<style>
#hubtabs{display:none;gap:8px;padding:10px 14px;border-block:1px solid #ffffff1c}
#hubtabs button{flex:1;padding:8px 0;font-weight:700}#hubtabs button.sel{background:var(--b);color:var(--bg);border-color:var(--b)}
#p.hub #hubtabs{display:flex}
#p.hub :is(.find,#libtoggle,#pinhead,#pins){display:none!important}
#p.hub:not(.min) #hubbtn{color:var(--b)}</style>`);
