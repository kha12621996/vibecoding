// Hallenkick – Mannschafts- und Spielernamen. Änderungen wirken erst nach "Bestätigen".
const DEFAULT_TEAMS = ['Heim', 'Auswärts'];
const DEFAULT_PLAYERS = ['Torwart', 'Spieler 2', 'Spieler 3', 'Spieler 4', 'Spieler 5'];

function loadNames() {
  const fallback = {
    teams: DEFAULT_TEAMS.slice(), players: [DEFAULT_PLAYERS.slice(), DEFAULT_PLAYERS.slice()],
    club: ['', ''], colors: ['#FF2D95', '#2BA8FF'],
  };
  try {
    const s = JSON.parse(localStorage.getItem('hallenkick-names'));
    if (s && Array.isArray(s.teams) && Array.isArray(s.players)) {
      delete s.pdiff; // frühere Spielerstufen werden nicht mehr verwendet
      s.club = Array.isArray(s.club) ? s.club : ['', ''];
      s.colors = Array.isArray(s.colors) ? s.colors : ['#FF2D95', '#2BA8FF'];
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

function teamName(t) {
  return curNames().teams[t] || DEFAULT_TEAMS[t];
}

function teamColor(t) {
  return curNames().colors[t] || (t === 0 ? '#FF2D95' : '#2BA8FF');
}

function playerName(p) {
  const list = curNames().players[p.team] || [];
  return (list[p.idx] || DEFAULT_PLAYERS[p.idx] || 'Spieler').slice(0, 12);
}

function applyScoreboardNames() {
  $('tn0').textContent = teamName(0);
  $('tn1').textContent = teamName(1);
  $('tn0').style.color = teamColor(0);
  $('tn1').style.color = teamColor(1);
}

// Eingabeformular ---------------------------------------------------
function nameField(label, id, value) {
  const wrap = document.createElement('label');
  wrap.className = 'tfield';
  const span = document.createElement('span');
  span.textContent = label;
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.maxLength = 14;
  inp.id = id;
  inp.value = value;
  wrap.append(span, inp);
  return wrap;
}

function buildTeamForm() {
  buildClubCols();
  const g = $('tgrid');
  g.innerHTML = '';
  [0, 1].forEach((t) => {
    const col = document.createElement('div');
    col.className = 'tcol';
    const h = document.createElement('h3');
    h.id = 'thead-' + t;
    h.textContent = (draft.teams[t] || DEFAULT_TEAMS[t]) + (t === 0 ? ' (du)' : ' (CPU)');
    col.append(h);
    for (let i = 0; i < 5; i++) {
      const row = document.createElement('div');
      row.className = 'prow';
      row.append(nameField(i === 0 ? 'Torwart' : 'Feldspieler ' + (i + 1), `in-player-${t}-${i}`, draft.players[t][i]));
      col.append(row);
    }
    g.append(col);
  });
}

// Liest die Eingaben nur in den Entwurf, übernommen wird erst beim Bestätigen
function readNames() {
  if (!draft) return;
  [0, 1].forEach((t) => {
    $('thead-' + t).textContent = draft.teams[t] + (t === 0 ? ' (du)' : ' (CPU)');
    for (let i = 0; i < 5; i++) {
      draft.players[t][i] = $(`in-player-${t}-${i}`).value.trim() || DEFAULT_PLAYERS[i];
    }
  });
}

function openTeams() {
  startDraft();
  buildTeamForm();
  $('menu').classList.add('hidden');
  $('teams').classList.remove('hidden');
}

// confirmed = true übernimmt den Entwurf, false verwirft ihn
function closeTeams(confirmed) {
  if (confirmed) {
    readNames();
    commitDraft();
  } else {
    discardDraft();
  }
  $('teams').classList.add('hidden');
  if (state.paused) openPause();
  else openMenu('HALLENKICK', 'Hauptmenü');
}

$('teamsBtn').addEventListener('click', openTeams);
$('teamsBack').addEventListener('click', () => closeTeams(false));
$('teamsOk').addEventListener('click', () => closeTeams(true));
$('tgrid').addEventListener('input', readNames);
applyScoreboardNames();
