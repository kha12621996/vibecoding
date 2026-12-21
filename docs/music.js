// Hallenkick – Musik (Jukebox): eigene MP3-Dateien als Playlist. Die Dateien werden im Browser
// (IndexedDB) gespeichert und bleiben nach dem Schließen erhalten. Wo der Browser das nicht erlaubt,
// gilt die Playlist nur bis zum Schließen. Die Musik läuft unabhängig vom Spiel weiter.
const MUSIC_DB = 'hallenkick-music';
const MUSIC_SET = 'hallenkick-music-settings';
const MAX_MB = 40;
const music = {
  db: null, saved: false, tracks: [], cur: -1, audio: new Audio(), url: '',
  shuffle: false, kickoff: true, volume: 0.6, wasPlaying: false,
};
music.audio.preload = 'metadata';

try {
  const s = JSON.parse(localStorage.getItem(MUSIC_SET));
  if (s) { music.shuffle = !!s.shuffle; music.kickoff = s.kickoff !== false; music.volume = Math.min(1, Math.max(0, +s.volume || 0)); }
} catch (e) { /* ignorieren */ }
music.audio.volume = music.volume;

function saveMusicSettings() {
  try { localStorage.setItem(MUSIC_SET, JSON.stringify({ shuffle: music.shuffle, kickoff: music.kickoff, volume: music.volume })); } catch (e) { /* ignorieren */ }
}

// --- Speicher (IndexedDB) ----------------------------------------------------
function openMusicDB() {
  return new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.open(MUSIC_DB, 1); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => req.result.createObjectStore('tracks', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbDo(mode, fn) {
  return new Promise((resolve, reject) => {
    if (!music.db) { resolve(null); return; }
    const tx = music.db.transaction('tracks', mode);
    const res = fn(tx.objectStore('tracks'));
    tx.oncomplete = () => resolve(res && res.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function loadMusic() {
  try {
    music.db = await openMusicDB();
    music.saved = true;
    const all = await new Promise((resolve, reject) => {
      const req = music.db.transaction('tracks').objectStore('tracks').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    music.tracks = all.sort((a, b) => a.pos - b.pos);
  } catch (e) {
    music.db = null; music.saved = false; // z. B. in eingebetteten Ansichten: nur bis zum Schließen
  }
  if (!$('music').classList.contains('hidden')) renderMusic();
}

function persistOrder() {
  music.tracks.forEach((t, i) => { t.pos = i; });
  return dbDo('readwrite', (st) => music.tracks.forEach((t) => st.put(t))).catch(() => {});
}

// Dauer einer Datei aus den Metadaten lesen
function readDuration(blob) {
  return new Promise((resolve) => {
    const a = new Audio(), url = URL.createObjectURL(blob);
    const done = (d) => { URL.revokeObjectURL(url); resolve(d); };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => done(-1);
    a.src = url;
  });
}

async function addFiles(files) {
  const list = [...files];
  let added = 0, skipped = [];
  for (const f of list) {
    const isMp3 = f.type === 'audio/mpeg' || f.type === 'audio/mp3' || /\.mp3$/i.test(f.name);
    if (!isMp3) { skipped.push(`${f.name} (kein MP3)`); continue; }
    if (f.size > MAX_MB * 1024 * 1024) { skipped.push(`${f.name} (größer als ${MAX_MB} MB)`); continue; }
    const dur = await readDuration(f);
    if (dur < 0) { skipped.push(`${f.name} (lässt sich nicht abspielen)`); continue; }
    const t = {
      id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: f.name.replace(/\.mp3$/i, '').replace(/[_]+/g, ' ').trim() || 'Titel',
      dur, pos: music.tracks.length, blob: f,
    };
    try {
      await dbDo('readwrite', (st) => st.put(t));
    } catch (e) {
      skipped.push(`${f.name} (Speicher voll)`);
      continue;
    }
    music.tracks.push(t);
    added++;
  }
  if (added && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  renderMusic();
  musicStatus((added ? `${added} Titel hinzugefügt.` : 'Nichts hinzugefügt.') + (skipped.length ? ' Übersprungen: ' + skipped.join(', ') + '.' : ''),
    skipped.length && !added ? 'err' : 'ok');
}

async function removeTrack(i) {
  const t = music.tracks[i];
  if (!t) return;
  try { await dbDo('readwrite', (st) => st.delete(t.id)); } catch (e) { /* ignorieren */ }
  const wasCur = i === music.cur, playing = !music.audio.paused;
  music.tracks.splice(i, 1);
  if (wasCur) {
    stopMusic();
    if (music.tracks.length && playing) playTrack(Math.min(i, music.tracks.length - 1));
  } else if (i < music.cur) music.cur--;
  await persistOrder();
  renderMusic();
  musicStatus(`„${t.name}“ entfernt.`, 'ok');
}

async function moveTrack(i, d) {
  const j = i + d;
  if (j < 0 || j >= music.tracks.length) return;
  [music.tracks[i], music.tracks[j]] = [music.tracks[j], music.tracks[i]];
  if (music.cur === i) music.cur = j; else if (music.cur === j) music.cur = i;
  await persistOrder();
  renderMusic();
}

// --- Abspielen ----------------------------------------------------------------
function playTrack(i) {
  const t = music.tracks[i];
  if (!t) return;
  if (music.url) URL.revokeObjectURL(music.url);
  music.url = URL.createObjectURL(t.blob);
  music.cur = i;
  music.audio.src = music.url;
  music.audio.play().catch(() => musicStatus('Abspielen wurde vom Browser blockiert – bitte noch einmal auf Abspielen tippen.', 'err'));
  renderMusic();
}

function stopMusic() {
  music.audio.pause();
  music.audio.removeAttribute('src');
  music.audio.load();
  if (music.url) URL.revokeObjectURL(music.url);
  music.url = '';
  music.cur = -1;
}

function nextIndex(dir) {
  const n = music.tracks.length;
  if (!n) return -1;
  if (music.shuffle && n > 1) {
    let k;
    do { k = Math.floor(Math.random() * n); } while (k === music.cur);
    return k;
  }
  return music.cur < 0 ? 0 : (music.cur + dir + n) % n;
}

function togglePlay() {
  if (!music.tracks.length) { musicStatus('Füge zuerst MP3-Dateien hinzu.', 'err'); return; }
  if (music.cur < 0) { playTrack(music.shuffle ? nextIndex(1) : 0); return; }
  if (music.audio.paused) music.audio.play().catch(() => {});
  else music.audio.pause();
}

music.audio.addEventListener('ended', () => { const k = nextIndex(1); if (k >= 0) playTrack(k); });
['play', 'pause'].forEach((ev) => music.audio.addEventListener(ev, () => {
  if (!$('music').classList.contains('hidden')) renderPlayer();
}));
music.audio.addEventListener('timeupdate', () => {
  if (!$('music').classList.contains('hidden')) updateProgress();
});

// Beim Anpfiff automatisch starten (Option), wenn gerade nichts läuft
function musicKickoff() {
  if (music.kickoff && music.tracks.length && music.audio.paused) {
    if (music.cur < 0) playTrack(music.shuffle ? nextIndex(1) : 0);
    else music.audio.play().catch(() => {});
  }
}

// App im Hintergrund: Musik anhalten und beim Zurückkommen fortsetzen
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { music.wasPlaying = !music.audio.paused; music.audio.pause(); }
  else if (music.wasPlaying) { music.wasPlaying = false; music.audio.play().catch(() => {}); }
});

// --- Fenster "Musik" ----------------------------------------------------------
function fmtTime(s) {
  if (!isFinite(s) || s < 0) return '–:––';
  s = Math.floor(s);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function musicStatus(text, kind = '') {
  const s = $('musicStatus');
  s.textContent = text;
  s.className = 'lnote' + (kind ? ' ' + kind : '');
}

function updateProgress() {
  const pos = $('mPos'), time = $('mTime');
  if (!pos || !time) return;
  const d = music.audio.duration, c = music.audio.currentTime;
  pos.max = isFinite(d) ? Math.floor(d) : 0;
  if (!pos.matches(':active')) pos.value = Math.floor(c || 0);
  time.textContent = `${fmtTime(c || 0)} / ${fmtTime(isFinite(d) ? d : (music.tracks[music.cur] || {}).dur)}`;
}

function renderPlayer() {
  const p = $('mPlayer');
  if (!p) return;
  p.innerHTML = '';
  const t = music.tracks[music.cur];
  p.append(el('div', 'mnow', t ? t.name : 'Kein Titel ausgewählt'));
  const pos = mk('input');
  pos.type = 'range'; pos.id = 'mPos'; pos.min = 0; pos.value = 0;
  pos.setAttribute('aria-label', 'Position im Titel');
  pos.disabled = !t;
  pos.addEventListener('input', () => { music.audio.currentTime = +pos.value; });
  p.append(pos, el('div', 'mtime', ''));
  p.lastChild.id = 'mTime';
  const ctl = el('div', 'mctl');
  const prev = btn('Zurück', () => { const k = nextIndex(-1); if (k >= 0) playTrack(k); }, !music.tracks.length);
  const play = btn(music.audio.paused ? 'Abspielen' : 'Pause', togglePlay, !music.tracks.length);
  play.className = 'mplay';
  const next = btn('Weiter', () => { const k = nextIndex(1); if (k >= 0) playTrack(k); }, !music.tracks.length);
  ctl.append(prev, play, next);
  p.append(ctl);
  updateProgress();
}

function renderMusic() {
  const body = $('musicBody'), btns = $('musicBtns');
  body.innerHTML = ''; btns.innerHTML = '';
  const wrap = el('div', 'mwrap');

  // links: Player und Einstellungen
  const left = el('div');
  left.append(el('h3', 'sidehead', 'Jetzt läuft'));
  const player = el('div', 'mplayer'); player.id = 'mPlayer';
  left.append(player);
  const opts = el('div', 'mopts');
  [['shuffle', 'Zufällige Reihenfolge'], ['kickoff', 'Beim Anpfiff automatisch starten']].forEach(([k, label]) => {
    const lab = el('label', 'mcheck');
    const cb = mk('input'); cb.type = 'checkbox'; cb.checked = music[k];
    cb.addEventListener('change', () => { music[k] = cb.checked; saveMusicSettings(); });
    lab.append(cb, el('span', '', label));
    opts.append(lab);
  });
  const vol = el('label', 'vol');
  vol.append(el('span', '', 'Musiklautstärke'));
  const vr = mk('input'); vr.type = 'range'; vr.min = 0; vr.max = 100; vr.value = Math.round(music.volume * 100);
  const vv = el('span', '', String(Math.round(music.volume * 100)));
  vr.addEventListener('input', () => { music.volume = vr.value / 100; music.audio.volume = music.volume; vv.textContent = vr.value; saveMusicSettings(); });
  vol.append(vr, vv);
  opts.append(vol);
  left.append(opts);

  // rechts: Playlist
  const right = el('div');
  right.append(el('h3', 'sidehead', `Playlist (${music.tracks.length})`));
  const add = el('label', 'maddbtn');
  const file = mk('input');
  file.type = 'file'; file.accept = '.mp3,audio/mpeg'; file.multiple = true;
  file.addEventListener('change', () => { if (file.files.length) { musicStatus('Wird hinzugefügt …'); addFiles(file.files); } file.value = ''; });
  add.append(el('span', '', '+ MP3 hinzufügen'), file);
  right.append(add);
  if (!music.tracks.length) {
    right.append(el('p', 'lnote', 'Noch keine Musik. Füge MP3-Dateien hinzu – sie werden als Playlist gespeichert.'));
  } else {
    const list = el('ol', 'mlist');
    music.tracks.forEach((t, i) => {
      const li = el('li', 'mrow' + (i === music.cur ? ' on' : ''));
      const title = el('button', 'mtitle');
      title.type = 'button';
      title.append(el('span', 'mnum', String(i + 1)), el('span', 'mname', t.name), el('span', 'mdur', fmtTime(t.dur)));
      title.setAttribute('aria-label', `${t.name} abspielen`);
      title.addEventListener('click', () => playTrack(i));
      const up = btn('▲', () => moveTrack(i, -1), i === 0); up.className = 'micon'; up.setAttribute('aria-label', 'Nach oben');
      const down = btn('▼', () => moveTrack(i, 1), i === music.tracks.length - 1); down.className = 'micon'; down.setAttribute('aria-label', 'Nach unten');
      const del = btn('✕', () => removeTrack(i)); del.className = 'micon'; del.setAttribute('aria-label', `${t.name} entfernen`);
      li.append(title, up, down, del);
      list.append(li);
    });
    right.append(list);
  }
  right.append(el('p', 'lnote', music.saved
    ? 'Die Playlist bleibt in diesem Browser gespeichert.'
    : 'Hier kann der Browser nichts dauerhaft speichern – die Playlist gilt nur bis zum Schließen.'));

  wrap.append(left, right);
  body.append(wrap);
  renderPlayer();
  btns.append(btn('Fertig', closeMusic));
}

function openMusic() {
  openMenu('MUSIK', 'Eigene MP3-Playlist – läuft im Menü und im Spiel');
  $('menu').classList.add('hidden');
  $('music').classList.remove('hidden');
  $('overlay').classList.add('compact');
  musicStatus('');
  renderMusic();
}

function closeMusic() {
  $('music').classList.add('hidden');
  if (state.paused && state.matchActive && !state.matchOver) openPause();
  else openMenu('HALLENKICK', 'Hauptmenü');
}

$('musicBtn').addEventListener('click', openMusic);
loadMusic();
