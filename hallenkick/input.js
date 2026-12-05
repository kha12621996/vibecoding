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
});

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

fitCanvas();
state.lastTime = performance.now();
// Vorschau-Hintergrund ohne laufendes Spiel
state.players = makePlayers();
resetPositions(0);
requestAnimationFrame(frame);
