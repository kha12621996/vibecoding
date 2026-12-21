// Hallenkick – Ligamodus: alle Mannschaften spielen einmal gegeneinander (Hinrunde).
// Dein Spiel pro Spieltag spielst du selbst, die übrigen Partien werden simuliert.
// Sieg 3 Punkte, Unentschieden 1 Punkt. Die Saison wird im Browser gespeichert.
const LEAGUE_KEY = 'hallenkick-league';
let league = loadLeague();
let leaguePick = null;     // gewählte Mannschaft vor dem Saisonstart
let leagueLast = null;     // Ergebnisse des zuletzt beendeten Spieltags (Index)
let cancelArmed = false;   // "Saison abbrechen" braucht einen zweiten Klick

function loadLeague() {
  try {
    const s = JSON.parse(localStorage.getItem(LEAGUE_KEY));
    if (s && Array.isArray(s.rounds) && Array.isArray(s.teams) && s.teams.every(clubById)) return s;
  } catch (e) { /* localStorage evtl. gesperrt oder kaputt */ }
  return null;
}

function saveLeague() {
  try {
    if (league) localStorage.setItem(LEAGUE_KEY, JSON.stringify(league));
    else localStorage.removeItem(LEAGUE_KEY);
  } catch (e) { /* ignorieren */ }
}

// Spielplan nach dem Kreisverfahren; bei ungerader Zahl hat pro Spieltag eine Mannschaft frei
function makeSchedule(ids) {
  const list = ids.slice();
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  if (list.length % 2) list.push(null);
  const n = list.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const games = [];
    for (let i = 0; i < n / 2; i++) {
      const x = list[i], y = list[n - 1 - i];
      if (!x || !y) continue;
      const swap = (r + i) % 2 === 1; // Heim/Auswärts abwechseln
      games.push({ h: swap ? y : x, a: swap ? x : y, gh: null, ga: null });
    }
    rounds.push(games);
    list.splice(1, 0, list.pop()); // alle außer dem ersten rotieren
  }
  return rounds;
}

function startSeason(clubId) {
  const ids = CLUBS.map((c) => c.id);
  league = { club: clubId, teams: ids, rounds: makeSchedule(ids), round: 0 };
  leagueLast = null;
  saveLeague();
}

function seasonOver() {
  return league && league.round >= league.rounds.length;
}

// Index deines Spiels im aktuellen Spieltag, -1 = spielfrei
function myGameIdx() {
  if (!league || seasonOver()) return -1;
  return league.rounds[league.round].findIndex((g) => g.h === league.club || g.a === league.club);
}

// Tore nach Poisson-Verteilung (realistische Fußballergebnisse)
function poisson(lambda) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L);
  return k - 1;
}

// Restliche Partien des Spieltags simulieren und zum nächsten Spieltag wechseln
function finishRound() {
  league.rounds[league.round].forEach((g) => {
    if (g.gh !== null) return;
    g.gh = poisson(1.6); g.ga = poisson(1.35);
    g.ev = simEvents(g);
  });
  leagueLast = league.round;
  league.round++;
  saveLeague();
}

// Ergebnis deines Ligaspiels eintragen (my = deine Tore). Gibt den Text fürs Menü zurück.
function leagueRecord(ctx, my, opp, ev = []) {
  if (!league || ctx.round !== league.round) return `${my} : ${opp}`;
  const g = league.rounds[ctx.round][ctx.idx];
  if (g.h === league.club) { g.gh = my; g.ga = opp; } else { g.gh = opp; g.ga = my; }
  g.ev = ev;
  const oppName = clubById(g.h === league.club ? g.a : g.h).name;
  finishRound();
  const word = my > opp ? 'Sieg' : my < opp ? 'Niederlage' : 'Unentschieden';
  return `${word} ${my} : ${opp} gegen ${oppName}`;
}

function leagueTable() {
  return standings(league.teams, league.rounds);
}

// Reihenfolge in Tabellen: Punkte, Tordifferenz, Tore, Name
function cmpRows(x, y) {
  return y.pkt - x.pkt || (y.tp - y.tm) - (x.tp - x.tm) || y.tp - x.tp || clubById(x.id).name.localeCompare(clubById(y.id).name);
}

// Tabelle aus Mannschaften und Spieltagen (Liga und Turnier-Gruppen)
function standings(teams, rounds) {
  const rows = {};
  teams.forEach((id) => { rows[id] = { id, sp: 0, s: 0, u: 0, n: 0, tp: 0, tm: 0, pkt: 0 }; });
  rounds.forEach((r) => r.forEach((g) => {
    if (g.gh === null) return;
    const h = rows[g.h], a = rows[g.a];
    h.sp++; a.sp++;
    h.tp += g.gh; h.tm += g.ga; a.tp += g.ga; a.tm += g.gh;
    if (g.gh > g.ga) { h.s++; a.n++; h.pkt += 3; }
    else if (g.gh < g.ga) { a.s++; h.n++; a.pkt += 3; }
    else { h.u++; a.u++; h.pkt++; a.pkt++; }
  }));
  return Object.values(rows).sort(cmpRows);
}

// Namen, Kader und Farben einer Modus-Partie: du steuerst immer Team 0
function setMatchNames(myId, oppId) {
  const me = clubById(myId), opp = clubById(oppId);
  state.matchNames = {
    teams: [me.name, opp.name],
    players: [me.players.slice(), opp.players.slice()],
    genders: [(me.genders || MALE5()).slice(), (opp.genders || MALE5()).slice()],
    bench: [(me.bench || []).slice(), (opp.bench || []).slice()],
    benchGenders: [(me.benchGenders || []).slice(), (opp.benchGenders || []).slice()],
    skins: [(me.skins || defaultSkins()).slice(), (opp.skins || defaultSkins()).slice()],
    benchSkins: [(me.benchSkins || []).slice(), (opp.benchSkins || []).slice()],
    colors: [me.color, opp.color],
    club: [me.id, opp.id],
  };
}

// Anpfiff deines Ligaspiels: du steuerst immer Team 0, die Namen kommen aus dem Kader
function playLeagueMatch() {
  const idx = myGameIdx();
  if (idx < 0) return;
  const g = league.rounds[league.round][idx];
  setMatchNames(league.club, g.h === league.club ? g.a : g.h);
  $('league').classList.add('hidden');
  startMatch({ kind: 'league', round: league.round, idx });
}

// --- Anzeige -------------------------------------------------------------
function el(tag, cls, text) {
  const e = mk(tag, cls);
  if (text !== undefined) e.textContent = text;
  return e;
}

function btn(text, onClick, disabled = false) {
  const b = el('button', '', text);
  b.type = 'button';
  b.disabled = disabled;
  b.addEventListener('click', onClick);
  return b;
}

function fixtureRow(g, withResult) {
  return fixtureItem(g, withResult, league.club);
}

let leagueTab = 'table';   // Ansicht im Ligamodus: Tabelle oder Torschützen

function buildPick(body, btns) {
  if (!leaguePick) leaguePick = state.names.club[0] || CLUBS[0].id;
  body.append(el('h3', 'sidehead', 'Wähle deine Mannschaft für die Saison'));
  body.append(el('p', 'lnote', `${CLUBS.length} Mannschaften, jeder gegen jeden. Sieg 3 Punkte, Unentschieden 1 Punkt.`));
  const grid = el('div', 'pgrid');
  CLUBS.forEach((c) => {
    const sel = leaguePick === c.id;
    const b = mk('button', 'pick' + (sel ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('aria-pressed', sel ? 'true' : 'false');
    b.style.setProperty('--c', readableColor(c.color));
    b.append(el('span', 'cur', sel ? '▶' : ''), el('span', 'pname', c.name));
    b.addEventListener('click', () => { leaguePick = c.id; buildLeague(); });
    grid.append(b);
  });
  body.append(grid);
  btns.append(btn('Zurück ins Menü', closeLeague));
  btns.append(btn('Saison starten', () => { startSeason(leaguePick); openLeague('Saison gestartet'); }));
}

function buildSeason(body, btns) {
  const myClub = clubById(league.club);
  const who = el('p', 'lnote myteam');
  const chip = el('strong', '', myClub.name);
  chip.style.setProperty('--c', readableColor(myClub.color));
  who.append('Deine Mannschaft: ', chip);
  body.append(who);
  body.append(viewTabs([['table', 'Tabelle'], ['scorers', 'Torschützen']], leagueTab, (k) => { leagueTab = k; buildLeague(); }));
  if (leagueTab === 'scorers') {
    body.append(scorerTable(league.rounds.flat(), league.club));
    buildSeasonButtons(btns);
    return;
  }
  const wrap = el('div', 'lwrap');
  // Tabelle
  const left = el('div');
  const over = seasonOver();
  left.append(el('h3', 'sidehead', over ? 'Abschlusstabelle' : `Tabelle – Spieltag ${league.round + 1} von ${league.rounds.length}`));
  const tbl = el('table', 'ltable');
  const head = el('tr');
  [['Pl.', ''], ['Mannschaft', 'tn'], ['Sp', ''], ['S', 'opt'], ['U', 'opt'], ['N', 'opt'], ['Tore', ''], ['Diff', 'opt'], ['Pkt', '']]
    .forEach(([t, c]) => head.append(el('th', c, t)));
  const thead = el('thead'); thead.append(head); tbl.append(thead);
  const tbody = el('tbody');
  leagueTable().forEach((r, i) => {
    const tr = el('tr', r.id === league.club ? 'me' : '');
    const c = clubById(r.id);
    const name = el('td', 'tn', c.name);
    name.style.setProperty('--c', readableColor(c.color));
    const diff = r.tp - r.tm;
    tr.append(el('td', '', `${i + 1}.`), name, el('td', '', r.sp), el('td', 'opt', r.s), el('td', 'opt', r.u), el('td', 'opt', r.n),
      el('td', '', `${r.tp}:${r.tm}`), el('td', 'opt', diff > 0 ? `+${diff}` : diff), el('td', 'pk', r.pkt));
    tbody.append(tr);
  });
  tbl.append(tbody);
  left.append(tbl);

  // Spieltage
  const right = el('div');
  if (over) {
    const champ = clubById(leagueTable()[0].id);
    right.append(el('h3', 'sidehead', 'Meister'));
    right.append(el('p', 'lnote', champ.id === league.club ? `Glückwunsch! ${champ.name} ist Meister.` : `${champ.name} ist Meister.`));
  } else {
    right.append(el('h3', 'sidehead', `${league.round + 1}. Spieltag`));
    const list = el('div', 'fxlist');
    league.rounds[league.round].forEach((g) => list.append(fixtureRow(g, false)));
    right.append(list);
    if (myGameIdx() < 0) right.append(el('p', 'lnote', 'Deine Mannschaft hat an diesem Spieltag spielfrei.'));
  }
  if (leagueLast !== null) {
    right.append(el('h3', 'sidehead', `Ergebnisse ${leagueLast + 1}. Spieltag`));
    const list = el('div', 'fxlist');
    league.rounds[leagueLast].forEach((g) => list.append(fixtureRow(g, true)));
    right.append(list);
  }
  wrap.append(left, right);
  body.append(wrap);

  buildSeasonButtons(btns);
}

// Zurück zur Mannschaftswahl (die gespeicherte Saison endet dabei); bisherige Mannschaft vorausgewählt
function leagueToPick(msg) {
  leaguePick = league ? league.club : leaguePick;
  league = null; leagueLast = null; leagueTab = 'table';
  saveLeague();
  openLeague(msg);
}

function buildSeasonButtons(btns) {
  const over = seasonOver();
  if (over) {
    btns.append(btn('Zurück ins Menü', closeLeague));
    btns.append(btn('Neue Saison', () => leagueToPick('Neue Saison: Mannschaft wählen')));
    return;
  }
  // Mannschaft wechseln beendet die laufende Saison, daher zweiter Klick zur Bestätigung
  const label = 'Mannschaft wechseln';
  const change = btn(label, () => {
    if (!cancelArmed) {
      cancelArmed = true;
      change.textContent = 'Saison beenden? Nochmal klicken';
      setTimeout(() => { cancelArmed = false; if (change.isConnected) change.textContent = label; }, 3000);
      return;
    }
    cancelArmed = false;
    leagueToPick('Neue Saison: Mannschaft wählen');
  });
  btns.append(change, btn('Zurück ins Menü', closeLeague));
  if (myGameIdx() < 0) {
    btns.append(btn('Spieltag simulieren', () => { finishRound(); openLeague(`${leagueLast + 1}. Spieltag simuliert`); }));
  } else {
    const g = league.rounds[league.round][myGameIdx()];
    const opp = clubById(g.h === league.club ? g.a : g.h);
    btns.append(btn(`Anpfiff gegen ${opp.name}`, playLeagueMatch));
  }
}

function buildLeague() {
  const body = $('leagueBody'), btns = $('leagueBtns');
  body.innerHTML = ''; btns.innerHTML = '';
  cancelArmed = false;
  if (league) buildSeason(body, btns);
  else buildPick(body, btns);
}

function openLeague(msg) {
  const title = league ? clubById(league.club).name : 'Wähle deine Mannschaft und starte die Saison.';
  openMenu('LIGAMODUS', msg || title);
  $('menu').classList.add('hidden');
  $('league').classList.remove('hidden');
  $('overlay').classList.add('compact');
  buildLeague();
}

function closeLeague() {
  state.matchNames = null;
  applyScoreboardNames();
  $('league').classList.add('hidden');
  openMenu('HALLENKICK', 'Hauptmenü');
}

$('leagueBtn').addEventListener('click', () => openLeague());
