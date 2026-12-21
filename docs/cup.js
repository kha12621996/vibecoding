// Hallenkick – Turnier: reine K.-o.-Runde oder Gruppenphase mit anschließender K.-o.-Runde.
// Alle Mannschaften nehmen teil. Dein Spiel spielst du selbst, alle anderen werden simuliert.
// Endet ein K.-o.-Spiel unentschieden, entscheidet ein (simuliertes) Elfmeterschießen.
const CUP_KEY = 'hallenkick-cup';
let cup = loadCup();
let cupSetup = { format: 'ko', club: null };
let cupLast = null;          // zuletzt beendete Runde: { type: 'group', day } oder { type: 'ko', r }
let cupCancelArmed = false;

function loadCup() {
  try {
    const s = JSON.parse(localStorage.getItem(CUP_KEY));
    if (s && Array.isArray(s.teams) && s.teams.every(clubById) && Array.isArray(s.ko)) return s;
  } catch (e) { /* localStorage evtl. gesperrt oder kaputt */ }
  return null;
}

function saveCup() {
  try {
    if (cup) localStorage.setItem(CUP_KEY, JSON.stringify(cup));
    else localStorage.removeItem(CUP_KEY);
  } catch (e) { /* ignorieren */ }
}

function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function roundName(matches) {
  return { 1: 'Finale', 2: 'Halbfinale', 4: 'Viertelfinale', 8: 'Achtelfinale' }[matches] || `Runde der letzten ${matches * 2}`;
}

// --- Aufbau ---------------------------------------------------------------
function koGame(h, a) {
  return { h, a, gh: null, ga: null, pen: null, w: a === null ? h : null }; // a = null: Freilos
}

// Erste K.-o.-Runde aus allen Mannschaften; Freilose auf getrennte Bracket-Hälften verteilt
function koFromTeams(ids) {
  let P = 2;
  while (P < ids.length) P *= 2;
  const n = P / 2, byes = P - ids.length;
  const slots = [];
  for (let m = 0; m < n; m += 2) slots.push(m);
  for (let m = 1; m < n; m += 2) slots.push(m);
  const byeSet = new Set(slots.slice(0, byes));
  const list = shuffled(ids), games = [];
  let i = 0;
  for (let m = 0; m < n; m++) {
    if (byeSet.has(m)) games.push(koGame(list[i++], null));
    else { games.push(koGame(list[i], list[i + 1])); i += 2; }
  }
  return games;
}

// Gruppen von etwa vier Mannschaften (bis 5 Mannschaften: eine Gruppe)
function makeGroups(ids) {
  const n = ids.length, G = n <= 5 ? 1 : Math.round(n / 4);
  const groups = [];
  for (let g = 0; g < G; g++) groups.push({ name: 'ABCD'[g], teams: [] });
  shuffled(ids).forEach((id, i) => groups[i % G].teams.push(id));
  groups.forEach((g) => { g.rounds = makeSchedule(g.teams); });
  return groups;
}

function groupDays() {
  return Math.max(...cup.groups.map((g) => g.rounds.length));
}

// Wer kommt weiter: 1 Gruppe -> Finale der ersten zwei, 2 Gruppen -> Halbfinale über Kreuz,
// 3 Gruppen -> drei Sieger + bester Zweiter im Halbfinale, 4 Gruppen -> Viertelfinale über Kreuz
function koFromGroups() {
  const tabs = cup.groups.map((g) => standings(g.teams, g.rounds));
  const W = tabs.map((t) => t[0].id), R = tabs.map((t) => t[1].id);
  const G = tabs.length;
  let pairs;
  if (G === 1) pairs = [[W[0], R[0]]];
  else if (G === 2) pairs = [[W[0], R[1]], [W[1], R[0]]];
  else if (G === 3) {
    const best = tabs.map((t, gi) => ({ ...t[1], gi })).sort(cmpRows)[0];
    const others = [0, 1, 2].filter((x) => x !== best.gi);
    pairs = [[W[others[0]], best.id], [W[best.gi], W[others[1]]]];
  } else pairs = [[W[0], R[1]], [W[2], R[3]], [W[1], R[0]], [W[3], R[2]]];
  return pairs.map(([h, a]) => koGame(h, a));
}

function startCup(format, club) {
  const ids = CLUBS.map((c) => c.id);
  cup = { format, club, teams: ids, phase: format === 'groups' ? 'groups' : 'ko', groups: [], groupDay: 0, ko: [], champion: null };
  if (format === 'groups') cup.groups = makeGroups(ids);
  else cup.ko = [koFromTeams(ids)];
  cupLast = null;
  saveCup();
}

// --- Spielbetrieb -----------------------------------------------------------
function shootout() {
  let a = 0, b = 0;
  for (let i = 0; i < 5; i++) { if (Math.random() < 0.75) a++; if (Math.random() < 0.75) b++; }
  while (a === b) { if (Math.random() < 0.75) a++; if (Math.random() < 0.75) b++; }
  return [a, b];
}

function decide(g) {
  if (g.gh > g.ga) g.w = g.h;
  else if (g.gh < g.ga) g.w = g.a;
  else { g.pen = shootout(); g.w = g.pen[0] > g.pen[1] ? g.h : g.a; }
}

function stillIn() {
  if (cup.phase === 'done') return cup.champion === cup.club;
  if (cup.phase === 'groups') return true;
  return cup.ko[cup.ko.length - 1].some((g) => g.h === cup.club || g.a === cup.club);
}

// Dein offenes Spiel in der aktuellen Runde: { phase, g, r, i, game } oder null
function myCupGame() {
  if (!cup || cup.phase === 'done') return null;
  if (cup.phase === 'groups') {
    for (let g = 0; g < cup.groups.length; g++) {
      const r = cup.groups[g].rounds[cup.groupDay];
      const i = r ? r.findIndex((x) => x.h === cup.club || x.a === cup.club) : -1;
      if (i >= 0) return { phase: 'groups', g, r: cup.groupDay, i, game: r[i] };
    }
    return null;
  }
  const r = cup.ko.length - 1;
  const i = cup.ko[r].findIndex((x) => x.a !== null && (x.h === cup.club || x.a === cup.club));
  return i >= 0 && cup.ko[r][i].w === null ? { phase: 'ko', r, i, game: cup.ko[r][i] } : null;
}

function finishGroupDay() {
  cup.groups.forEach((g) => (g.rounds[cup.groupDay] || []).forEach((x) => {
    if (x.gh === null) { x.gh = poisson(1.6); x.ga = poisson(1.35); x.ev = simEvents(x); }
  }));
  cupLast = { type: 'group', day: cup.groupDay };
  cup.groupDay++;
  if (cup.groupDay >= groupDays()) { cup.phase = 'ko'; cup.ko = [koFromGroups()]; }
  saveCup();
}

function finishKoRound() {
  const r = cup.ko.length - 1, games = cup.ko[r];
  games.forEach((g) => { if (g.w === null) { g.gh = poisson(1.5); g.ga = poisson(1.5); g.ev = simEvents(g); decide(g); } });
  cupLast = { type: 'ko', r };
  const winners = games.map((g) => g.w);
  if (winners.length === 1) { cup.champion = winners[0]; cup.phase = 'done'; }
  else {
    const next = [];
    for (let i = 0; i < winners.length; i += 2) next.push(koGame(winners[i], winners[i + 1]));
    cup.ko.push(next);
  }
  saveCup();
}

function simulateRest() {
  while (cup.phase !== 'done') {
    if (cup.phase === 'groups') finishGroupDay(); else finishKoRound();
  }
}

// Ergebnis deines Turnierspiels eintragen (my = deine Tore). Gibt den Text fürs Menü zurück.
function cupRecord(ctx, my, opp, ev = []) {
  if (!cup) return `${my} : ${opp}`;
  const g = ctx.phase === 'groups' ? cup.groups[ctx.g].rounds[ctx.r][ctx.i] : cup.ko[ctx.r] && cup.ko[ctx.r][ctx.i];
  if (!g || g.gh !== null) return `${my} : ${opp}`;
  const home = g.h === cup.club;
  g.gh = home ? my : opp; g.ga = home ? opp : my;
  g.ev = ev;
  const oppName = clubById(home ? g.a : g.h).name;
  let text = `${my > opp ? 'Sieg' : my < opp ? 'Niederlage' : 'Unentschieden'} ${my} : ${opp} gegen ${oppName}`;

  if (ctx.phase === 'groups') {
    finishGroupDay();
    if (cup.phase === 'ko') {
      text += stillIn() ? ` – Gruppenphase überstanden, weiter im ${roundName(cup.ko[0].length)}!` : ' – in der Gruppenphase ausgeschieden.';
    }
    return text;
  }
  decide(g);
  if (g.pen) {
    const [ph, pa] = g.pen, mp = home ? ph : pa, op = home ? pa : ph;
    text += `, Elfmeterschießen ${mp} : ${op}`;
  }
  const won = g.w === cup.club, rName = roundName(cup.ko[ctx.r].length);
  finishKoRound();
  if (!won) text += ` – im ${rName} ausgeschieden.`;
  else if (cup.phase === 'done') text += ' – Turniersieg!';
  else text += ` – weiter im ${roundName(cup.ko[cup.ko.length - 1].length)}!`;
  return text;
}

function playCupMatch() {
  const m = myCupGame();
  if (!m) return;
  setMatchNames(cup.club, m.game.h === cup.club ? m.game.a : m.game.h);
  $('cup').classList.add('hidden');
  startMatch({ kind: 'cup', phase: m.phase, g: m.g, r: m.r, i: m.i });
}

// --- Anzeige ----------------------------------------------------------------
function buildCupSetup(body, btns) {
  if (!cupSetup.club || !clubById(cupSetup.club)) cupSetup.club = state.names.club[0] && clubById(state.names.club[0]) ? state.names.club[0] : CLUBS[0].id;
  const n = CLUBS.length;
  if (n < 4 && cupSetup.format === 'groups') cupSetup.format = 'ko';

  body.append(el('h3', 'sidehead', 'Turnierform'));
  const seg = el('div', 'seg');
  [['ko', 'K.-o.-Runde'], ['groups', 'Gruppenphase + K.-o.']].forEach(([f, label]) => {
    const b = el('button', 'seg-btn' + (cupSetup.format === f ? ' on' : ''), label);
    b.type = 'button';
    b.setAttribute('aria-pressed', cupSetup.format === f ? 'true' : 'false');
    b.disabled = f === 'groups' && n < 4;
    b.addEventListener('click', () => { cupSetup.format = f; buildCup(); });
    seg.append(b);
  });
  body.append(seg);

  let P = 2;
  while (P < n) P *= 2;
  let info;
  if (cupSetup.format === 'ko') {
    info = `${n} Mannschaften, ab dem ${roundName(P / 2)}` + (P > n ? `, ${P - n} Freilos${P - n > 1 ? 'e' : ''} für die erste Runde` : '') +
      '. Wer verliert, ist raus. Bei Unentschieden entscheidet das Elfmeterschießen.';
  } else {
    const G = n <= 5 ? 1 : Math.round(n / 4);
    const rule = G === 1 ? 'Die ersten zwei spielen das Finale.' : G === 3 ? 'Die Gruppensieger und der beste Zweite erreichen das Halbfinale.'
      : `Die ersten zwei jeder Gruppe erreichen das ${G === 2 ? 'Halbfinale' : 'Viertelfinale'}.`;
    info = `${n} Mannschaften in ${G === 1 ? 'einer Gruppe' : G + ' Gruppen'}, jeder gegen jeden. ${rule} Danach K.-o.-Runde mit Elfmeterschießen bei Unentschieden.`;
  }
  body.append(el('p', 'lnote', info));

  body.append(el('h3', 'sidehead', 'Wähle deine Mannschaft'));
  const grid = el('div', 'pgrid');
  CLUBS.forEach((c) => {
    const sel = cupSetup.club === c.id;
    const b = mk('button', 'pick' + (sel ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('aria-pressed', sel ? 'true' : 'false');
    b.style.setProperty('--c', readableColor(c.color));
    b.append(el('span', 'cur', sel ? '▶' : ''), el('span', 'pname', c.name));
    b.addEventListener('click', () => { cupSetup.club = c.id; buildCup(); });
    grid.append(b);
  });
  body.append(grid);
  btns.append(btn('Zurück ins Menü', closeCup));
  btns.append(btn('Turnier starten', () => { startCup(cupSetup.format, cupSetup.club); openCup('Turnier gestartet'); }));
}

function groupTable(group, gi) {
  const box = el('div');
  box.append(el('h3', 'sidehead', `Gruppe ${group.name}`));
  const tbl = el('table', 'ltable');
  const head = el('tr');
  [['Pl.', ''], ['Mannschaft', 'tn'], ['Sp', ''], ['Tore', ''], ['Diff', 'opt'], ['Pkt', '']].forEach(([t, c]) => head.append(el('th', c, t)));
  const thead = el('thead'); thead.append(head); tbl.append(thead);
  const tbody = el('tbody');
  const qualify = cup.groups.length === 3 ? 1 : 2; // bei drei Gruppen: sicher nur der Sieger
  standings(group.teams, group.rounds).forEach((r, i) => {
    const tr = el('tr', [r.id === cup.club ? 'me' : '', i < qualify ? 'q' : ''].join(' ').trim());
    const c = clubById(r.id);
    const name = el('td', 'tn', c.name);
    name.style.setProperty('--c', readableColor(c.color));
    const diff = r.tp - r.tm;
    tr.append(el('td', '', `${i + 1}.`), name, el('td', '', r.sp), el('td', '', `${r.tp}:${r.tm}`), el('td', 'opt', diff > 0 ? `+${diff}` : diff), el('td', 'pk', r.pkt));
    tbody.append(tr);
  });
  tbl.append(tbody);
  box.append(tbl);
  return box;
}

function buildCupGroups(body) {
  // Ab drei Gruppen: Tabellen zweispaltig, Spieltag und Ergebnisse darunter nebeneinander
  const many = cup.groups.length >= 3;
  const wrap = el('div', 'lwrap' + (many ? ' many' : ''));
  const left = el('div', 'cupgroups');
  cup.groups.forEach((g, gi) => left.append(groupTable(g, gi)));
  const right = el('div', 'cupdays');
  const cur = el('div'), prev = el('div');
  right.append(cur, prev);
  const days = groupDays();
  cur.append(el('h3', 'sidehead', `Spieltag ${cup.groupDay + 1} von ${days}`));
  const list = el('div', 'fxlist');
  cup.groups.forEach((g) => (g.rounds[cup.groupDay] || []).forEach((x) => list.append(fixtureRowFor(x, false, cup.club))));
  cur.append(list);
  if (!myCupGame()) cur.append(el('p', 'lnote', 'Deine Mannschaft hat an diesem Spieltag spielfrei.'));
  if (cupLast && cupLast.type === 'group') {
    prev.append(el('h3', 'sidehead', `Ergebnisse Spieltag ${cupLast.day + 1}`));
    const last = el('div', 'fxlist');
    cup.groups.forEach((g) => (g.rounds[cupLast.day] || []).forEach((x) => last.append(fixtureRowFor(x, true, cup.club))));
    prev.append(last);
  }
  wrap.append(left, right);
  body.append(wrap);
}

function fixtureRowFor(g, withResult, club) {
  return fixtureItem(g, withResult, club);
}

let cupTab = 'overview';   // Ansicht im Turnier: Übersicht oder Torschützen

// Alle Spiele des Turniers (Gruppen und K.-o.), Freilose ausgenommen
function cupGames() {
  const groupGames = cup.groups.flatMap((g) => g.rounds.flat());
  return groupGames.concat(cup.ko.flat().filter((g) => g.a !== null));
}

function bracketTeam(id, score, game) {
  const done = game.w !== null && game.a !== null;
  const cls = id === null ? 'tbd' : !done ? '' : game.w === id ? 'win' : 'lose';
  const row = el('div', 'bt ' + cls);
  if (id) row.style.setProperty('--c', readableColor(clubById(id).color));
  row.append(el('span', '', id ? clubById(id).name : (game.a === null && game.w ? 'Freilos' : '–')), el('span', 'sc', score === null ? '' : String(score)));
  return row;
}

function buildBracket(body) {
  // Anzahl Runden aus der ersten K.-o.-Runde
  const first = cup.ko[0].length;
  const total = Math.round(Math.log2(first)) + 1;
  const br = el('div', 'bracket');
  for (let r = 0; r < total; r++) {
    const n = first / 2 ** r;
    const col = el('div', 'bcol');
    const isCur = cup.phase === 'ko' && r === cup.ko.length - 1;
    col.append(el('h4', isCur ? 'cur' : '', roundName(n)));
    const ms = el('div', 'bmatches');
    for (let i = 0; i < n; i++) {
      const g = (cup.ko[r] || [])[i] || { h: null, a: null, gh: null, ga: null, pen: null, w: null };
      const mine = g.h === cup.club || g.a === cup.club;
      const box = el('div', 'bm' + (mine ? ' me' : ''));
      if (g.a === null && g.h !== null) {
        box.append(bracketTeam(g.h, null, g));
        const bye = el('div', 'bt tbd'); bye.append(el('span', '', 'Freilos'), el('span', 'sc', ''));
        box.append(bye);
      } else {
        box.append(bracketTeam(g.h, g.gh, g), bracketTeam(g.a, g.ga, g));
        if (g.pen) box.append(el('div', 'bpen', `n. E. ${g.pen[0]} : ${g.pen[1]}`));
      }
      ms.append(box);
    }
    col.append(ms);
    br.append(col);
  }
  body.append(br);
}

// Torschützenliste und die Spiele der zuletzt beendeten Runde mit allen Torschützen
function buildCupScorers(body) {
  const wrap = el('div', 'lwrap');
  wrap.append(scorerTable(cupGames(), cup.club));
  const right = el('div');
  if (cupLast) {
    const games = cupLast.type === 'group'
      ? cup.groups.flatMap((g) => g.rounds[cupLast.day] || [])
      : cup.ko[cupLast.r].filter((g) => g.a !== null);
    right.append(el('h3', 'sidehead', cupLast.type === 'group' ? `Ergebnisse Spieltag ${cupLast.day + 1}` : `Ergebnisse ${roundName(cup.ko[cupLast.r].length)}`));
    const list = el('div', 'fxlist');
    games.forEach((g) => list.append(fixtureItem(g, true, cup.club)));
    right.append(list);
  } else right.append(el('p', 'lnote', 'Hier erscheinen die Spiele der letzten Runde mit allen Torschützen.'));
  wrap.append(right);
  body.append(wrap);
}

// Zurück zur Turnierauswahl (das gespeicherte Turnier endet dabei); Form und Mannschaft vorausgewählt
function cupToSetup(msg) {
  if (cup) cupSetup = { format: cup.format, club: cup.club };
  cup = null; cupLast = null; cupTab = 'overview';
  saveCup();
  openCup(msg);
}

function buildCupRunning(body, btns) {
  const fmt = cup.format === 'groups' ? 'Gruppenphase + K.-o.' : 'K.-o.-Runde';
  const me = clubById(cup.club).name;
  let status;
  if (cup.phase === 'done') status = cup.champion === cup.club ? `Glückwunsch! ${me} gewinnt das Turnier.` : `Turniersieger: ${clubById(cup.champion).name}.`;
  else if (cup.phase === 'groups') status = 'Gruppenphase, danach K.-o.-Runde';
  else status = `${fmt} · ${roundName(cup.ko[cup.ko.length - 1].length)} · ` + (stillIn() ? `${me} ist noch dabei` : `${me} ist ausgeschieden`);
  body.append(el('p', 'lnote', status));
  const myClub = clubById(cup.club);
  const who = el('p', 'lnote myteam');
  const chip = el('strong', '', myClub.name);
  chip.style.setProperty('--c', readableColor(myClub.color));
  who.append('Deine Mannschaft: ', chip);
  body.append(who);
  body.append(viewTabs([['overview', 'Übersicht'], ['scorers', 'Torschützen']], cupTab, (k) => { cupTab = k; buildCup(); }));

  if (cupTab === 'scorers') buildCupScorers(body);
  else if (cup.phase === 'groups') buildCupGroups(body);
  else buildBracket(body);

  if (cup.phase === 'done') {
    btns.append(btn('Zurück ins Menü', closeCup));
    btns.append(btn('Neues Turnier', () => cupToSetup('Neues Turnier: Form und Mannschaft wählen')));
    return;
  }
  // Mannschaft wechseln beendet das laufende Turnier, daher zweiter Klick zur Bestätigung
  const label = 'Mannschaft wechseln';
  const change = btn(label, () => {
    if (!cupCancelArmed) {
      cupCancelArmed = true;
      change.textContent = 'Turnier beenden? Nochmal klicken';
      setTimeout(() => { cupCancelArmed = false; if (change.isConnected) change.textContent = label; }, 3000);
      return;
    }
    cupCancelArmed = false;
    cupToSetup('Neues Turnier: Form und Mannschaft wählen');
  });
  btns.append(change, btn('Zurück ins Menü', closeCup));

  const m = myCupGame();
  if (m) {
    const opp = clubById(m.game.h === cup.club ? m.game.a : m.game.h).name;
    const what = m.phase === 'groups' ? 'Gruppenspiel' : roundName(cup.ko[m.r].length);
    btns.append(btn(`Anpfiff gegen ${opp} (${what})`, playCupMatch));
  } else if (!stillIn()) {
    btns.append(btn('Turnier zu Ende simulieren', () => { simulateRest(); openCup(`Turniersieger: ${clubById(cup.champion).name}`); }));
  } else if (cup.phase === 'groups') {
    btns.append(btn('Spieltag simulieren', () => { finishGroupDay(); openCup(cup.phase === 'ko' ? 'Gruppenphase beendet' : 'Spieltag simuliert'); }));
  } else {
    const name = roundName(cup.ko[cup.ko.length - 1].length);
    btns.append(btn(`${name} simulieren`, () => { finishKoRound(); openCup(`${name} simuliert (Freilos)`); }));
  }
}

function buildCup() {
  const body = $('cupBody'), btns = $('cupBtns');
  body.innerHTML = ''; btns.innerHTML = '';
  cupCancelArmed = false;
  if (cup) buildCupRunning(body, btns);
  else buildCupSetup(body, btns);
}

function openCup(msg) {
  openMenu('TURNIER', msg || (cup ? clubById(cup.club).name : 'Turnierform und Mannschaft wählen.'));
  $('menu').classList.add('hidden');
  $('cup').classList.remove('hidden');
  $('overlay').classList.add('compact');
  buildCup();
}

function closeCup() {
  state.matchNames = null;
  applyScoreboardNames();
  $('cup').classList.add('hidden');
  openMenu('HALLENKICK', 'Hauptmenü');
}

$('cupBtn').addEventListener('click', () => openCup());
