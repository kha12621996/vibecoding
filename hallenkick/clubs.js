// Hallenkick – Mannschaftsauswahl im einfachen Stil: du wählst eine der Mannschaften,
// der Gegner (CPU) wird automatisch gesetzt. Auswahl wirkt erst nach "Bestätigen" (Entwurf in names.js).
// Nutzt mk() aus teamnames.js. Änderungen und eigene Mannschaften aus dem Editor (editor.js)
// liegen im Browser und werden über die Standardmannschaften gelegt.
const DEFAULT_CLUBS = [
  { id: 'kickperts', name: 'Kicksperts', color: '#FF2D95', players: ['Peter B', 'Nikolaos', 'Kosta', 'Lukas', 'Ideal'] },
  { id: 'fellbach', name: 'SG Fellbach', color: '#2BA8FF', players: ['Ilkan', 'Niklas', 'Khalid', 'Kha', 'Torben'] },
  { id: 'eintracht', name: 'Eintracht Gala', color: '#FF8A00', players: ['Joshua R', 'Thorsten', 'Sinan', 'Muhsin', 'Musti'] },
  { id: 'strg', name: 'Strg + Entf + Alt', color: '#E10600', players: ['Michael M', 'Gabriel', 'Niklas G', 'Maxi', 'Joshua L'] },
  { id: 'torfinder', name: 'Torfinder', color: '#8E5BFF', players: ['Simon N', 'Kai', 'Justin', 'Gabriel', 'Miguel'] },
  { id: 'hopfenritter', name: 'Hopfenritter', color: '#00D1C1', players: ['Frank', 'Daniel', 'Mario', 'Dirk', 'Raphael R'] },
  { id: 'alteeliten', name: 'Die Alten Eliten', color: '#A9B4C2', players: ['Markus', 'Martin', 'Urs', 'Nick', 'Raphael H'] },
];

// Editor-Daten: edits = geänderte Standardmannschaften (nach id), custom = eigene Mannschaften
const CLUB_KEY = 'hallenkick-clubs';
let clubStore = loadClubStore();
const CLUBS = [];
rebuildClubs();

function loadClubStore() {
  try {
    const s = JSON.parse(localStorage.getItem(CLUB_KEY));
    if (s && typeof s.edits === 'object' && Array.isArray(s.custom)) return s;
  } catch (e) { /* localStorage evtl. gesperrt oder kaputt */ }
  return { edits: {}, custom: [] };
}

function saveClubStore() {
  try { localStorage.setItem(CLUB_KEY, JSON.stringify(clubStore)); } catch (e) { /* ignorieren */ }
}

// Liste neu aufbauen (in place, damit alle Dateien dieselbe CLUBS-Liste behalten)
function rebuildClubs() {
  const list = DEFAULT_CLUBS.map((c) => {
    const e = clubStore.edits[c.id];
    return e ? { id: c.id, name: e.name, color: e.color, players: e.players.slice() } : { ...c, players: c.players.slice() };
  }).concat(clubStore.custom.map((c) => ({ ...c, players: c.players.slice() })));
  CLUBS.splice(0, CLUBS.length, ...list);
}

function isDefaultClub(id) {
  return DEFAULT_CLUBS.some((c) => c.id === id);
}

// Gewählte Mannschaften der freien Partie an eine geänderte oder gelöschte Mannschaft anpassen
function syncSelectedClubs(changedId) {
  let changed = false;
  [0, 1].forEach((t) => {
    const id = state.names.club[t];
    if (!id || id !== changedId) return;
    if (clubById(id)) applyClub(state.names, t, id);
    else applyClub(state.names, t, CLUBS.find((c) => c.id !== state.names.club[1 - t]).id);
    changed = true;
  });
  if (changed) { saveNames(); applyScoreboardNames(); }
}

// Gespeicherte Auswahl auf geänderte Kader umstellen (nur unveränderte alte Namen)
(function migrateRenames() {
  const RENAMES = [['fellbach', 0, 'Simon F', 'Ilkan'], ['strg', 1, 'Miguel', 'Gabriel'],
    ['hopfenritter', 3, 'Urs', 'Dirk'], ['hopfenritter', 4, 'Martin', 'Raphael R']];
  let changed = false;
  [0, 1].forEach((t) => RENAMES.forEach(([club, i, from, to]) => {
    const list = state.names.players[t];
    if (state.names.club[t] === club && list && list[i] === from) { list[i] = to; changed = true; }
  }));
  if (changed) saveNames();
})();

function clubById(id) {
  return CLUBS.find((c) => c.id === id);
}

// Nächste Mannschaft in der Liste (zyklisch), als Gegner
function nextClubId(id) {
  const i = CLUBS.findIndex((c) => c.id === id);
  return CLUBS[(i + 1) % CLUBS.length].id;
}

// Übernimmt Name, Spielernamen und Trikotfarbe einer Mannschaft für Team t im Entwurf N
function applyClub(N, t, id) {
  const c = clubById(id);
  if (!c) return;
  N.teams[t] = c.name;
  N.players[t] = c.players.slice();
  N.colors[t] = c.color;
  N.club[t] = c.id;
}

// Du wählst eine Mannschaft. Ist sie beim Gegner, bekommt er deine bisherige (oder die nächste).
function pickClub(id) {
  const N = draft;
  if (N.club[0] === id) return;
  if (N.club[1] === id) applyClub(N, 1, N.club[0] || nextClubId(id));
  applyClub(N, 0, id);
  buildClubs();
  liveSave();
}

function buildClubs() {
  const g = $('clubGrid');
  g.innerHTML = '';
  const wrap = mk('div', 'cwrap');
  const grid = mk('div', 'pgrid');
  CLUBS.forEach((c) => {
    const sel = draft.club[0] === c.id;
    const b = mk('button', 'pick' + (sel ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('aria-pressed', sel ? 'true' : 'false');
    b.style.setProperty('--c', c.color);
    const cur = mk('span', 'cur');
    cur.textContent = sel ? '▶' : '';
    const name = mk('span', 'pname');
    name.textContent = sel ? draft.teams[0] : c.name;
    b.append(cur, name);
    b.addEventListener('click', () => pickClub(c.id));
    grid.append(b);
  });
  wrap.append(grid);
  g.append(wrap);
}

// Alle Mannschaften spaltenweise im Spielernamen-Fenster; Klick wählt deine Mannschaft,
// vorher werden die eingetippten Spielernamen in den Entwurf übernommen
function buildClubCols() {
  const g = $('clubCols');
  if (!g) return;
  g.innerHTML = '';
  CLUBS.forEach((c) => {
    const sel = draft && draft.club[0] === c.id;
    const b = mk('button', 'colpick' + (sel ? ' on' : ''));
    b.type = 'button';
    b.style.setProperty('--c', c.color);
    const head = mk('span', 'colhead');
    head.textContent = sel ? draft.teams[0] : c.name;
    const list = mk('span', 'colplayers');
    list.textContent = c.players.join(' · ');
    b.append(head, list);
    b.addEventListener('click', () => {
      readNames();
      pickClub(c.id);
      buildTeamForm();
    });
    g.append(b);
  });
}

// Setzt Standardmannschaften, falls im Entwurf noch keine gewählt ist (wird von openTeamNames aufgerufen)
function prepareClubs() {
  if (!draft.club[0]) applyClub(draft, 0, CLUBS[0].id);
  if (!draft.club[1]) applyClub(draft, 1, nextClubId(draft.club[0]));
  buildClubs();
}

// Partie: links deine Mannschaft, rechts der Gegner. Beide Seiten wählen aus denselben Mannschaften.
function buildParty() {
  [0, 1].forEach((side) => {
    const g = $(side === 0 ? 'partyHome' : 'partyAway');
    g.innerHTML = '';
    CLUBS.forEach((c) => {
      const sel = draft.club[side] === c.id;
      const b = mk('button', 'pick' + (sel ? ' on' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', sel ? 'true' : 'false');
      b.style.setProperty('--c', c.color);
      const cur = mk('span', 'cur');
      cur.textContent = sel ? '▶' : '';
      const name = mk('span', 'pname');
      name.textContent = sel ? draft.teams[side] : c.name;
      b.append(cur, name);
      b.addEventListener('click', () => pickParty(side, c.id));
      g.append(b);
    });
  });
}

// Wählt eine Mannschaft für eine Seite. Steht sie schon auf der anderen Seite, tauschen die Seiten.
// Die gewählte Karte setzt den Namen auf die Mannschaft; ein Name aus dem Textfeld wird dabei ersetzt.
function pickParty(side, id) {
  const N = draft;
  if (N.club[side] === id) return;
  const other = 1 - side;
  if (N.club[other] === id) applyClub(N, other, N.club[side] || nextClubId(id));
  applyClub(N, side, id);
  buildParty();
}

function openParty() {
  startDraft();
  prepareClubs();
  buildParty();
  $('menu').classList.add('hidden');
  $('parties').classList.remove('hidden');
}

// confirmed = true übernimmt die Partie, false verwirft die Auswahl
function closeParty(confirmed) {
  if (confirmed) commitDraft();
  else discardDraft();
  $('parties').classList.add('hidden');
  if (state.paused) openPause();
  else openMenu('HALLENKICK', `${teamName(0)} gegen ${teamName(1)}`);
}

$('partyBtn').addEventListener('click', openParty);
$('partyBack').addEventListener('click', () => closeParty(false));
$('partyOk').addEventListener('click', () => closeParty(true));
