// Hallenkick – Mannschafts- und Spielernamen der freien Partie. Kader werden im Editor (editor.js) gepflegt.
const DEFAULT_TEAMS = ['Heim', 'Auswärts'];
const DEFAULT_PLAYERS = ['Torwart', 'Spieler 2', 'Spieler 3', 'Spieler 4', 'Spieler 5'];
const DEFAULT_PLAYERS_F = ['Torhüterin', 'Spielerin 2', 'Spielerin 3', 'Spielerin 4', 'Spielerin 5'];
const MALE5 = () => ['m', 'm', 'm', 'm', 'm'];
// Hauttöne der Figuren (Index wird je Spieler gespeichert). Ohne Auswahl wie bisher nach Position.
const SKIN_TONES = [
  { c: '#FFDBAC', n: 'Hell' }, { c: '#F1C27D', n: 'Mittelhell' }, { c: '#C68642', n: 'Mittel' }, { c: '#8D5524', n: 'Dunkel' },
];
const DEFAULT_SKINS = [1, 1, 2, 3, 0];
const DEFAULT_BENCH_SKINS = [1, 2, 0];
const defaultSkins = () => DEFAULT_SKINS.slice();
function skinIdx(v, fallback) { return Number.isInteger(v) && v >= 0 && v < SKIN_TONES.length ? v : fallback; }   // Figur je Spieler: 'm' = männlich, 'f' = weiblich

function loadNames() {
  const fallback = {
    teams: DEFAULT_TEAMS.slice(), players: [DEFAULT_PLAYERS.slice(), DEFAULT_PLAYERS.slice()],
    genders: [MALE5(), MALE5()], skins: [defaultSkins(), defaultSkins()], bench: [[], []], benchGenders: [[], []], benchSkins: [[], []],
    club: ['', ''], colors: ['#FF2D95', '#2BA8FF'],
  };
  try {
    const s = JSON.parse(localStorage.getItem('hallenkick-names'));
    if (s && Array.isArray(s.teams) && Array.isArray(s.players)) {
      delete s.pdiff; // frühere Spielerstufen werden nicht mehr verwendet
      s.club = Array.isArray(s.club) ? s.club : ['', ''];
      s.colors = Array.isArray(s.colors) ? s.colors : ['#FF2D95', '#2BA8FF'];
      s.genders = Array.isArray(s.genders) ? s.genders : [MALE5(), MALE5()];
      s.bench = Array.isArray(s.bench) ? s.bench : [[], []];
      s.skins = Array.isArray(s.skins) ? s.skins : [defaultSkins(), defaultSkins()];
      s.benchSkins = Array.isArray(s.benchSkins) ? s.benchSkins : [[], []];
      s.benchGenders = Array.isArray(s.benchGenders) ? s.benchGenders : [[], []];
      return s;
    }
  } catch (e) { /* localStorage evtl. gesperrt oder kaputt */ }
  return fallback;
}

function saveNames() {
  try { localStorage.setItem('hallenkick-names', JSON.stringify(state.names)); } catch (e) { /* ignorieren */ }
}

state.names = loadNames();

// Entwurf: solange ein Auswahl- oder Namensfenster offen ist, wird nur hier geändert
let draft = null;

function startDraft() {
  draft = JSON.parse(JSON.stringify(state.names));
}

function commitDraft() {
  if (!draft) return;
  state.names = draft;
  draft = null;
  saveNames();
  applyScoreboardNames();
}

function discardDraft() {
  draft = null;
}

// Namen der laufenden Partie: im Ligamodus die Liga-Paarung, sonst die freie Auswahl
function curNames() {
  return state.matchNames || state.names;
}

// Kleines Hilfsmittel: Element mit Klasse anlegen (genutzt von Partie, Liga, Turnier, Editor)
function mk(tag, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}

function teamName(t) {
  return curNames().teams[t] || DEFAULT_TEAMS[t];
}

function teamColor(t) {
  return curNames().colors[t] || (t === 0 ? '#FF2D95' : '#2BA8FF');
}

// Schriftfarbe für Namen auf dunklem Grund: zu dunkle Teamfarben werden aufgehellt
function readableColor(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return hex;
  const n = parseInt(m[1], 16), rgb = [n >> 16, (n >> 8) & 255, n & 255];
  const lin = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  if (lum >= 0.1) return hex;
  const t = lum < 0.05 ? 0.6 : 0.45; // Anteil Weiß
  return '#' + rgb.map((v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('');
}

// Hautfarbe eines Spielers in der laufenden Partie (nach Wechseln aus der Aufstellung)
function playerSkin(p) {
  const r = lineupIdx(p);
  let v;
  if (r >= 0 && state.lineup.skins) v = state.lineup.skins[p.team][r];
  else { const s = curNames().skins; v = s && s[p.team] ? s[p.team][p.idx] : undefined; }
  return SKIN_TONES[skinIdx(v, DEFAULT_SKINS[p.idx])].c;
}

// Figur eines Spielers in der laufenden Partie: 'm' oder 'f'
function playerGender(p) {
  const r = lineupIdx(p); // in der Partie zählt die aktuelle Aufstellung (nach Wechseln)
  if (r >= 0) return state.lineup.genders[p.team][r] === 'f' ? 'f' : 'm';
  const g = curNames().genders;
  return (g && g[p.team] && g[p.team][p.idx]) === 'f' ? 'f' : 'm';
}

function playerName(p) {
  const r = lineupIdx(p);
  if (r >= 0) return (state.lineup.roster[p.team][r] || DEFAULT_PLAYERS[p.idx] || 'Spieler').slice(0, 12);
  const list = curNames().players[p.team] || [];
  return (list[p.idx] || DEFAULT_PLAYERS[p.idx] || 'Spieler').slice(0, 12);
}

function applyScoreboardNames() {
  $('tn0').textContent = teamName(0);
  $('tn1').textContent = teamName(1);
  $('tn0').style.color = readableColor(teamColor(0));
  $('tn1').style.color = readableColor(teamColor(1));
}

applyScoreboardNames();
