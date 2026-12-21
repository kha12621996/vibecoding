// Hallenkick – Tastenbelegung: jede Aktion hat bis zu zwei Tasten. Eigene Belegung wird im Browser
// gespeichert. Gespeichert werden die Tastencodes (e.code, unabhängig vom Tastaturlayout) und dazu die
// beim Belegen angezeigte Beschriftung (e.key), damit z. B. auf deutschen Tastaturen Z und Y stimmen.
const KEY_ACTIONS = [
  ['up', 'Laufen hoch'], ['down', 'Laufen runter'], ['left', 'Laufen links'], ['right', 'Laufen rechts'],
  ['shoot', 'Schuss (halten = laden)'], ['pass', 'Pass'], ['cross', 'Flanke'], ['slide', 'Grätsche'],
  ['tackle', 'Tackling'], ['switch', 'Spieler wechseln'], ['call', 'Anspiel fordern'], ['pause', 'Pause / Menü'],
];
const DEFAULT_KEYS = {
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  shoot: ['Space', ''], pass: ['KeyE', ''], cross: ['KeyF', ''], slide: ['KeyG', ''], tackle: ['KeyT', ''],
  switch: ['KeyQ', 'ShiftLeft'], call: ['KeyI', ''], pause: ['Escape', 'KeyP'],
};
const KEYS_KEY = 'hallenkick-keys';
let keyLabels = {};             // code → Beschriftung (vom Belegen); wird in loadKeys gefüllt
let keyBinds = loadKeys();      // { aktion: [code1, code2] }
let KEYMAP = {};                // code → aktion (für input.js)
let keyListen = null;           // { action, slot } während auf eine Taste gewartet wird

function loadKeys() {
  const def = JSON.parse(JSON.stringify(DEFAULT_KEYS));
  try {
    const s = JSON.parse(localStorage.getItem(KEYS_KEY));
    if (s && s.binds) {
      keyLabels = s.labels || {};
      KEY_ACTIONS.forEach(([a]) => {
        const v = s.binds[a];
        if (Array.isArray(v)) def[a] = [v[0] || '', v[1] || ''];
      });
    }
  } catch (e) { /* localStorage evtl. gesperrt oder kaputt */ }
  return def;
}

function saveKeys() {
  try { localStorage.setItem(KEYS_KEY, JSON.stringify({ binds: keyBinds, labels: keyLabels })); } catch (e) { /* ignorieren */ }
}

function buildKeymap() {
  KEYMAP = {};
  KEY_ACTIONS.forEach(([a]) => keyBinds[a].forEach((code) => { if (code) KEYMAP[code] = a; }));
  updateHelp();
}

const KEY_NAMES = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Leertaste', Escape: 'Esc', Enter: 'Enter',
  Tab: 'Tab', ShiftLeft: 'Shift links', ShiftRight: 'Shift rechts', ControlLeft: 'Strg links', ControlRight: 'Strg rechts',
  AltLeft: 'Alt', AltRight: 'Alt Gr', CapsLock: 'Feststelltaste', Backquote: '^', Minus: 'ß', Equal: '´',
  BracketLeft: 'Ü', BracketRight: '+', Semicolon: 'Ö', Quote: 'Ä', Backslash: '#', Comma: ',', Period: '.', Slash: '-',
  IntlBackslash: '<', NumpadEnter: 'Num Enter', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num ÷',
};

function keyName(code) {
  if (!code) return '—';
  if (keyLabels[code]) return keyLabels[code];
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1];
  if ((m = /^Digit(\d)$/.exec(code))) return m[1];
  if ((m = /^Numpad(\d)$/.exec(code))) return 'Num ' + m[1];
  if ((m = /^F(\d+)$/.exec(code))) return 'F' + m[1];
  return code;
}

// Beschriftung einer gedrückten Taste (Buchstaben groß, Sondertasten über KEY_NAMES)
function labelFromEvent(e) {
  if (KEY_NAMES[e.code]) return KEY_NAMES[e.code];
  if (e.key && e.key.length === 1 && e.key !== ' ') return e.key.toUpperCase();
  return keyName(e.code);
}

// Hilfezeile unter dem Spielfeld aus der aktuellen Belegung
function updateHelp() {
  const h = $('help');
  if (!h) return;
  const k = (a) => keyBinds[a].filter(Boolean).map(keyName).join('/') || '—';
  const move = [0, 1].map((s) => ['up', 'left', 'down', 'right'].map((a) => keyName(keyBinds[a][s])).filter((x) => x !== '—').join(' '))
    .filter(Boolean).join(' / ');
  h.textContent = `Laufen: ${move || '—'} · Schuss: ${k('shoot')} (halten = laden) · Pass: ${k('pass')} · Flanke: ${k('cross')} · `
    + `Grätsche: ${k('slide')} · Tackling: ${k('tackle')} · Wechsel: ${k('switch')} · Anspiel: ${k('call')} · Pause: ${k('pause')}`;
}

// --- Fenster "Tastenbelegung" --------------------------------------------------
function keyStatus(text, kind = '') {
  const s = $('keysStatus');
  s.textContent = text;
  s.className = 'lnote' + (kind ? ' ' + kind : '');
}

function renderKeys() {
  const body = $('keysBody'), btns = $('keysBtns');
  body.innerHTML = ''; btns.innerHTML = '';
  const tbl = el('table', 'ltable keytable');
  const head = el('tr');
  [['Aktion', 'tn'], ['Taste 1', ''], ['Taste 2', '']].forEach(([t, c]) => head.append(el('th', c, t)));
  const thead = el('thead'); thead.append(head); tbl.append(thead);
  const tbody = el('tbody');
  KEY_ACTIONS.forEach(([a, label]) => {
    const tr = el('tr');
    tr.append(el('td', 'tn plain', label));
    [0, 1].forEach((slot) => {
      const td = el('td');
      const listening = keyListen && keyListen.action === a && keyListen.slot === slot;
      const b = el('button', 'keybtn' + (listening ? ' on' : ''), listening ? 'Taste drücken …' : keyName(keyBinds[a][slot]));
      b.type = 'button';
      b.setAttribute('aria-label', `${label}, Taste ${slot + 1}: ${keyName(keyBinds[a][slot])}. Zum Ändern klicken.`);
      b.addEventListener('click', () => {
        keyListen = { action: a, slot };
        keyStatus(`Drücke die neue Taste für „${label}“. Esc bricht ab, Entf löscht die Taste.`);
        renderKeys();
      });
      td.append(b);
      tr.append(td);
    });
    tbody.append(tr);
  });
  tbl.append(tbody);
  body.append(tbl);
  btns.append(btn('Standard wiederherstellen', () => {
    keyBinds = JSON.parse(JSON.stringify(DEFAULT_KEYS));
    keyLabels = {};
    keyListen = null;
    saveKeys(); buildKeymap(); renderKeys();
    keyStatus('Standardbelegung wiederhergestellt.', 'ok');
  }));
  btns.append(btn('Fertig', closeKeys));
}

// Während auf eine Taste gewartet wird, fängt dieser Listener sie ab, bevor das Spiel sie sieht
window.addEventListener('keydown', (e) => {
  if (!keyListen) return;
  e.preventDefault();
  e.stopPropagation();
  const { action, slot } = keyListen;
  const label = KEY_ACTIONS.find(([a]) => a === action)[1];
  keyListen = null;
  if (e.code === 'Escape') { keyStatus('Abgebrochen.'); renderKeys(); return; }
  if (e.code === 'Delete' || e.code === 'Backspace') {
    keyBinds[action][slot] = '';
    saveKeys(); buildKeymap(); renderKeys();
    keyStatus(`Taste für „${label}“ entfernt.`, 'ok');
    return;
  }
  // Taste war schon vergeben? Dann dort entfernen
  let moved = '';
  KEY_ACTIONS.forEach(([a, l]) => keyBinds[a].forEach((c, s) => {
    if (c === e.code && !(a === action && s === slot)) { keyBinds[a][s] = ''; moved = l; }
  }));
  keyBinds[action][slot] = e.code;
  keyLabels[e.code] = labelFromEvent(e);
  saveKeys(); buildKeymap(); renderKeys();
  keyStatus(`„${label}“: ${keyName(e.code)}` + (moved ? ` (bei „${moved}“ entfernt)` : '') + '.', 'ok');
}, true);

function openKeys() {
  keyListen = null;
  openMenu('TASTENBELEGUNG', 'Taste anklicken und dann die neue Taste drücken.');
  $('menu').classList.add('hidden');
  $('keys').classList.remove('hidden');
  $('overlay').classList.add('compact');
  keyStatus('');
  renderKeys();
}

function closeKeys() {
  keyListen = null;
  $('keys').classList.add('hidden');
  if (state.paused && state.matchActive && !state.matchOver) openPause();
  else openMenu('HALLENKICK', 'Hauptmenü');
}

$('keysBtn').addEventListener('click', openKeys);
buildKeymap();
