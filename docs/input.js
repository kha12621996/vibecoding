// Hallenkick – Tastatur, Touch-Buttons, Start und Initialisierung
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'shoot', KeyE: 'pass', KeyF: 'cross', KeyG: 'slide', KeyT: 'tackle',
  KeyQ: 'switch', ShiftLeft: 'switch', ShiftRight: 'switch', KeyI: 'call',
};
const HELD = new Set(['up', 'down', 'left', 'right', 'shoot']);

function setInput(action, on) {
  if (HELD.has(action)) {
    input[action] = on;
  } else if (on) {
    input.pressed.push(action);
  }
}

window.addEventListener('keydown', (e) => {
  // In Eingabefeldern (Namen, Lautstärke, Spielzeit) werden alle Tasten normal getippt
  if (e.target && e.target.matches && e.target.matches('input, textarea, select')) return;
  // Startbild: Enter oder Leertaste öffnet das Hauptmenü
  if (!state.ready && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); readyClicked(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (!e.repeat) togglePause();
    e.preventDefault();
    return;
  }
  const a = KEYMAP[e.code];
  if (!a) return;
  e.preventDefault();
  if (e.repeat && a !== 'shoot') return;
  setInput(a, true);
});
window.addEventListener('keyup', (e) => {
  const a = KEYMAP[e.code];
  if (!a) return;
  setInput(a, false);
});
window.addEventListener('blur', () => {
  ['up', 'down', 'left', 'right', 'shoot'].forEach((k) => input[k] = false);
  input.ax = 0; input.ay = 0;
});

// Joystick: Daumen auf den Kreis, Richtung frei in 360°, kleine Ausschläge werden ignoriert
(function joystick() {
  const stick = $('stick'), knob = $('knob');
  let id = null;
  const reset = () => { id = null; input.ax = 0; input.ay = 0; knob.style.transform = ''; stick.classList.remove('on'); };
  const move = (e) => {
    const r = stick.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy), lim = r.width * 0.32;
    if (d > lim) { dx *= lim / d; dy *= lim / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    if (d < lim * 0.25) { input.ax = 0; input.ay = 0; } else { input.ax = dx / Math.hypot(dx, dy); input.ay = dy / Math.hypot(dx, dy); }
  };
  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    id = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch (err) { /* ohne Capture weiter */ }
    stick.classList.add('on');
    move(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => stick.addEventListener(t, (e) => { if (e.pointerId === id) reset(); }));
  window.addEventListener('blur', reset);
})();

// Vollbild (Android): Spiel füllt den Bildschirm, möglichst im Querformat
(function fullscreen() {
  const b = $('fsBtn');
  const el = document.documentElement;
  if (!document.fullscreenEnabled || !el.requestFullscreen) { b.remove(); return; }
  const label = () => { b.textContent = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild'; };
  b.addEventListener('click', () => {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
    el.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape').catch(() => {}) : null)
      .catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => { label(); setTimeout(fitCanvas, 100); });
  label();
})();

// App gewechselt oder Bildschirm aus: Spiel pausieren und Ton anhalten
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state.matchActive && !state.matchOver && !state.paused) openPause();
    if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend();
  } else if (audio.ctx && state.ready) audio.ctx.resume();
});

// Als App installierbar und offline spielbar (nur über https, nicht als lokale Datei)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* z. B. in eingebetteten Ansichten nicht erlaubt */ }
}

// Touch-Buttons (gleiche Aktionen wie Tastatur)
document.querySelectorAll('#pad button').forEach((btn) => {
  const k = btn.dataset.k;
  const down = (e) => { e.preventDefault(); btn.classList.add('down'); setInput(k, true); };
  const up = (e) => { e.preventDefault(); btn.classList.remove('down'); setInput(k, false); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointerleave', up);
  btn.addEventListener('pointercancel', up);
});

$('startBtn').addEventListener('click', () => startMatch());
$('resumeBtn').addEventListener('click', () => resumeGame());
$('quitBtn').addEventListener('click', () => quitMatch());
$('menuBtn').addEventListener('click', () => menuButtonClicked());
$('overlay').addEventListener('click', (e) => {
  if (!state.ready && !e.target.closest('#menu')) readyClicked();
});
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', () => setTimeout(fitCanvas, 200));

fitCanvas();
state.lastTime = performance.now();
// Vorschau-Hintergrund ohne laufendes Spiel
state.players = makePlayers();
resetPositions(0);
requestAnimationFrame(frame);
