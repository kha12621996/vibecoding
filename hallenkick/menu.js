// Hallenkick – Menü, Pause, Lautstärke und Soundeffekte
const audio = { ctx: null, master: null, volume: 0.7 };

try {
  const saved = parseFloat(localStorage.getItem('hallenkick-vol'));
  if (!isNaN(saved)) audio.volume = Math.min(1, Math.max(0, saved));
} catch (e) { /* localStorage evtl. gesperrt */ }

// Wird beim ersten Mausklick aufgerufen (Browser erlauben Ton erst nach Interaktion)
function initAudio() {
  if (!audio.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.connect(audio.ctx.destination);
    } catch (e) { audio.ctx = null; return; }
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume();
  audio.master.gain.value = audio.volume;
}

function setVolume(v) {
  audio.volume = Math.min(1, Math.max(0, v));
  if (audio.master) audio.master.gain.value = audio.volume;
  $('vol').value = Math.round(audio.volume * 100);
  $('volVal').textContent = Math.round(audio.volume * 100);
  try { localStorage.setItem('hallenkick-vol', String(audio.volume)); } catch (e) { /* ignorieren */ }
}

function tone(freq, dur, type = 'square', vol = 0.3, slide = 0) {
  if (!audio.ctx || audio.volume <= 0) return;
  const t0 = audio.ctx.currentTime;
  const o = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g);
  g.connect(audio.master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

// Jubel der Zuschauer: anschwellendes, gefiltertes Rauschen
function crowdRoar(dur = 2.2, vol = 0.3) {
  if (!audio.ctx || audio.volume <= 0) return;
  const A = audio.ctx, len = Math.floor(A.sampleRate * dur);
  const buf = A.createBuffer(1, len, A.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = A.createBufferSource();
  src.buffer = buf;
  const bp = A.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 850; bp.Q.value = 0.5;
  const g = A.createGain(), t0 = A.currentTime;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(bp); bp.connect(g); g.connect(audio.master);
  src.start(t0); src.stop(t0 + dur);
}

function sfx(name) {
  if (!audio.ctx) return;
  switch (name) {
    case 'kick': tone(180, 0.08, 'square', 0.2, -80); break;
    case 'whistle': tone(2200, 0.35, 'sine', 0.25); break;
    case 'goal':
      crowdRoar();
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.25), i * 120));
      break;
    case 'tackle': tone(120, 0.15, 'sawtooth', 0.25, -60); break;
  }
}

// Menü-Anzeige -------------------------------------------------------
function openMenu(title, text) {
  $('clickHint').classList.add('hidden');
  $('ovTitle').textContent = title;
  $('ovText').textContent = text;
  $('menu').classList.remove('hidden');
  $('tnames').classList.add('hidden');
  $('parties').classList.add('hidden');
  $('league').classList.add('hidden');
  $('editor').classList.add('hidden');
  $('cup').classList.add('hidden');
  $('overlay').classList.remove('ready');
  $('overlay').classList.remove('compact');
  $('overlay').classList.remove('hidden');
  $('resumeBtn').disabled = !state.matchActive || state.matchOver;
  $('duration').disabled = state.matchActive && !state.matchOver;
  $('difficulty').disabled = state.matchActive && !state.matchOver;
  $('teamNamesBtn').disabled = state.matchActive && !state.matchOver;
  $('partyBtn').disabled = state.matchActive && !state.matchOver;
  $('leagueBtn').disabled = state.matchActive && !state.matchOver;
  $('editorBtn').disabled = state.matchActive && !state.matchOver;
  $('cupBtn').disabled = state.matchActive && !state.matchOver;
  $('startBtn').textContent = state.matchActive && !state.matchOver ? 'Neues Spiel' : 'Anpfiff';
  $('quitBtn').classList.toggle('hidden', !state.matchActive || state.matchOver);
}

function hideMenu() {
  $('overlay').classList.add('hidden');
}

function openPause() {
  if (!state.matchActive || state.matchOver) return;
  state.paused = true;
  openMenu('PAUSE', 'Spiel pausiert.');
}

function resumeGame() {
  if (!state.matchActive || state.matchOver) return;
  state.paused = false;
  input.pressed.length = 0;
  hideMenu();
}

// Spiel beenden: laufende Partie ohne Wertung abbrechen, zurück ins Hauptmenü
function quitMatch() {
  if (!state.matchActive || state.matchOver) return;
  state.matchId++;            // ausstehende Tor-/Halbzeit-Timer ignorieren
  state.league = null;        // abgebrochenes Ligaspiel wird nicht gewertet
  state.matchNames = null;
  applyScoreboardNames();
  state.matchActive = false;
  state.matchOver = false;
  state.running = false;
  state.paused = false;
  state.charging = false; state.charge = 0;
  input.pressed.length = 0;
  state.score = [0, 0]; $('s0').textContent = 0; $('s1').textContent = 0;
  state.half = 1; state.timeLeft = HALF_TIME; $('half').textContent = '1. HALBZEIT';
  state.popups = []; state.particles = [];
  state.players = makePlayers();
  state.control = 4;
  resetPositions(0);
  openMenu('HALLENKICK', 'Hauptmenü');
}

function togglePause() {
  if (!state.ready) return;
  if (state.paused) resumeGame();
  else openPause();
}

function menuButtonClicked() {
  if (state.matchActive && !state.matchOver) togglePause();
  else openMenu('HALLENKICK', 'Hauptmenü');
}

// Erster Klick: Spiel ist bereit, Ton wird freigeschaltet
function readyClicked() {
  if (state.ready) return;
  state.ready = true;
  initAudio();
  openMenu('HALLENKICK', 'Hauptmenü');
}

$('vol').addEventListener('input', (e) => setVolume(e.target.value / 100));
setVolume(audio.volume);

// Schwierigkeit der CPU (gilt ab dem nächsten Anpfiff)
function setDifficulty(key) {
  if (!DIFFS[key]) return;
  DIFF = key;
  $('difficulty').value = key;
  try { localStorage.setItem('hallenkick-diff', key); } catch (e) { /* ignorieren */ }
}
$('difficulty').addEventListener('change', (e) => setDifficulty(e.target.value));
try {
  const k = localStorage.getItem('hallenkick-diff');
  if (k) setDifficulty(k);
} catch (e) { /* localStorage evtl. gesperrt */ }

// Spielzeit pro Halbzeit (Sekunden), gilt ab dem nächsten Anpfiff
function setDuration(sec) {
  HALF_TIME = sec;
  $('duration').value = String(sec);
  if (!state.matchActive || state.matchOver) {
    state.timeLeft = sec;
    const m = Math.floor(sec / 60), s = sec % 60;
    $('time').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  try { localStorage.setItem('hallenkick-half', String(sec)); } catch (e) { /* ignorieren */ }
}

$('duration').addEventListener('change', (e) => setDuration(parseInt(e.target.value, 10)));
try {
  const saved = parseInt(localStorage.getItem('hallenkick-half'), 10);
  if ([60, 90, 180, 300].includes(saved)) setDuration(saved);
} catch (e) { /* localStorage evtl. gesperrt */ }
