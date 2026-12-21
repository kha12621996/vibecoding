// Hallenkick – Mannschaften und Partie-Auswahl (deine Mannschaft und Gegner).
// Auswahl wirkt erst nach "Bestätigen" (Entwurf in names.js).
// Nutzt mk() aus names.js. Änderungen und eigene Mannschaften aus dem Editor (editor.js)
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
    const src = e || c;
    return { id: c.id, name: src.name, color: src.color, players: src.players.slice(), genders: (src.genders || MALE5()).slice(),
      skins: (src.skins || defaultSkins()).slice(),
      bench: (src.bench || []).slice(), benchGenders: (src.benchGenders || []).slice(), benchSkins: (src.benchSkins || []).slice() };
  }).concat(clubStore.custom.map((c) => ({ ...c, players: c.players.slice(), genders: (c.genders || MALE5()).slice(),
    skins: (c.skins || defaultSkins()).slice(),
    bench: (c.bench || []).slice(), benchGenders: (c.benchGenders || []).slice(), benchSkins: (c.benchSkins || []).slice() })));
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

// Gewählte Mannschaften der freien Partie mit dem aktuellen Kader abgleichen:
// Spielernamen werden nur noch im Editor geändert. Ist (noch) keine gültige Mannschaft
// gewählt – z. B. auf einem neuen Gerät oder in der frisch installierten App –, werden wie im
// Partie-Fenster die erste und die nächste Mannschaft gesetzt. Sonst zeigte das Spielfeld nur
// Platzhalter wie „Spieler 2“ statt der Namen aus dem Editor.
(function syncSavedSelection() {
  const N = state.names;
  if (!Array.isArray(N.club)) N.club = ['', ''];
  [0, 1].forEach((t) => {
    const id = N.club[t];
    if (id && clubById(id)) { applyClub(N, t, id); return; }
    const other = N.club[1 - t];
    const pick = t === 0 ? CLUBS[0].id : nextClubId(N.club[0]);
    applyClub(N, t, pick !== other || CLUBS.length < 2 ? pick : nextClubId(pick));
  });
  saveNames();
  applyScoreboardNames();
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
  if (!Array.isArray(N.genders)) N.genders = [MALE5(), MALE5()];
  N.genders[t] = (c.genders || MALE5()).slice();
  if (!Array.isArray(N.bench)) N.bench = [[], []];
  if (!Array.isArray(N.benchGenders)) N.benchGenders = [[], []];
  N.bench[t] = (c.bench || []).slice();
  N.benchGenders[t] = (c.benchGenders || []).slice();
  if (!Array.isArray(N.skins)) N.skins = [defaultSkins(), defaultSkins()];
  if (!Array.isArray(N.benchSkins)) N.benchSkins = [[], []];
  N.skins[t] = (c.skins || defaultSkins()).slice();
  N.benchSkins[t] = (c.benchSkins || []).slice();
  N.colors[t] = c.color;
  N.club[t] = c.id;
}

// Setzt Standardmannschaften, falls im Entwurf noch keine gewählt ist (wird von openParty aufgerufen)
function prepareClubs() {
  if (!draft.club[0]) applyClub(draft, 0, CLUBS[0].id);
  if (!draft.club[1]) applyClub(draft, 1, nextClubId(draft.club[0]));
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
      b.style.setProperty('--c', readableColor(c.color));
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
