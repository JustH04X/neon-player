// Full screen: a live, blurred copy of whatever is behind the player.
// Windows can't blur behind a see-through window for us, so the screen is captured small, blurred and drawn back.
// While it runs, the player is hidden from screen capture so it doesn't film itself.
const glass = document.createElement('canvas');
glass.id = 'glass'; glass.width = 384; glass.height = 216; glass.hidden = true;
full.prepend(glass);
let behind = null, behindRun = 0;

function stopBehind() {
  behindRun++;
  if (!behind) return;
  clearInterval(behind.timer); behind.stream?.getTracks().forEach(t => t.stop()); behind = null;
  glass.hidden = true; desk.backdrop(false);
}
async function startBehind() {
  if (behind || full.hidden || localStorage.blur === 'off' || document.body.classList.contains('game')) return;
  const run = ++behindRun, mine = behind = {};
  try {
    const source = await desk.backdrop(true);
    if (run !== behindRun) return;
    if (!source?.id) throw new Error(source?.error || 'no screen');
    // give Windows a moment to leave the player out of the picture
    await new Promise(done => setTimeout(done, 120));
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: {
      chromeMediaSource: 'desktop', chromeMediaSourceId: source.id, maxWidth: 640, maxHeight: 360, maxFrameRate: 20 } } });
    if (run !== behindRun) return stream.getTracks().forEach(t => t.stop());
    const video = document.createElement('video');
    video.muted = true; video.srcObject = stream; await video.play();
    if (run !== behindRun) return stream.getTracks().forEach(t => t.stop());
    const pen = glass.getContext('2d'), edge = 16;
    const draw = () => {
      const w = video.videoWidth, h = video.videoHeight, c = source.crop;
      if (!w) return;
      pen.filter = 'blur(5px) brightness(.78) saturate(1.2)';
      // drawn a little oversize, so the blur has no faded border
      pen.drawImage(video, c.x * w, c.y * h, c.w * w, c.h * h, -edge, -edge, glass.width + edge * 2, glass.height + edge * 2);
      glass.hidden = false;
    };
    Object.assign(mine, { stream, timer: setInterval(draw, 50) });
  } catch (e) {
    console.log('backdrop', e.message);
    if (run === behindRun) { stopBehind(); say('Couldn’t blur the background, so it’s just see-through'); }
  }
}
const backdropWanted = () => { stopBehind(); startBehind(); };
new MutationObserver(() => full.hidden ? stopBehind() : startBehind()).observe(full, { attributes: true, attributeFilter: ['hidden'] });
new MutationObserver(() => { const off = document.body.classList.contains('game'); if (off) stopBehind(); else startBehind(); })
  .observe(document.body, { attributes: true, attributeFilter: ['class'] });

$('game').closest('.card').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="blurback"> Blur what’s behind in full screen</label>');
$('blurback').checked = localStorage.blur !== 'off';
$('blurback').onchange = e => { localStorage.blur = e.target.checked ? 'on' : 'off'; backdropWanted(); };

document.head.insertAdjacentHTML('beforeend', `<style>#glass{position:absolute;inset:0;width:100%;height:100%}#glass[hidden]{display:none}</style>`);
