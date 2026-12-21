// Hallenkick – Torschützen und Vorlagen für Ligamodus und Turnier.
// Im echten Spiel zählt die Ballberührung (state.touches): letzter Kontakt = Torschütze,
// der Mitspieler davor = Vorlage. Simulierte Spiele bekommen ausgewürfelte Torschützen.
// Ein Tor-Eintrag: { c: Mannschaft, der das Tor zählt, s: Torschütze, a: Vorlage|null, og: Eigentor, m: Minute }
const SCORE_W = [0.03, 0.8, 0.8, 1.3, 1.3]; // Torwart trifft fast nie, vorne häufiger
const ASSIST_W = [0.25, 1, 1, 1, 1];

function rosterName(list, i) {
  return (list && list[i]) || DEFAULT_PLAYERS[i];
}

function pickWeighted(weights, skip) {
  const w = weights.map((x, i) => (i === skip ? 0 : x));
  let r = Math.random() * w.reduce((s, x) => s + x, 0);
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
  return w.length - 1;
}

// Spielminute im Stil einer Hallenpartie (2 × 20 Minuten), unabhängig von der echten Spielzeit
function matchMinute() {
  const elapsed = (state.half - 1) * HALF_TIME + (HALF_TIME - Math.max(0, state.timeLeft));
  return Math.min(40, Math.max(1, Math.ceil(elapsed / (2 * HALF_TIME) * 40)));
}

function fullName(p) {
  const r = lineupIdx(p);
  if (r >= 0) return state.lineup.roster[p.team][r];
  return rosterName(curNames().players[p.team], p.idx);
}

// Torschütze und Vorlage eines eben gefallenen Tors aus den letzten Ballberührungen
function goalEvent(team) {
  const t = state.touches;
  let s = null, a = null, og = false;
  if (t.length) {
    const last = state.players[t[t.length - 1]];
    s = fullName(last);
    if (last.team !== team) og = true;
    else if (t.length > 1) {
      const prev = state.players[t[t.length - 2]];
      if (prev.team === team) a = fullName(prev);
    }
  }
  return { team, s, a, og, m: matchMinute() };
}

// Tore des gerade beendeten Spiels im Speicherformat (Team 0 = deine Mannschaft)
function matchEvents() {
  const clubs = state.matchNames ? state.matchNames.club : [null, null];
  return state.goals.map((g) => ({ c: clubs[g.team], s: g.s || 'Unbekannt', a: g.a, og: g.og, m: g.m }));
}

// Ausgewürfelte Torschützen für ein simuliertes Ergebnis
function simEvents(g) {
  const ev = [];
  // Kader inkl. Bank: Auswechselspieler kommen seltener zum Einsatz und treffen seltener
  const squad = (id) => {
    const c = clubById(id), B = (c.bench || []).filter(Boolean);
    return { names: c.players.slice(0, 5).concat(B), sw: SCORE_W.concat(B.map(() => 0.45)), aw: ASSIST_W.concat(B.map(() => 0.4)) };
  };
  const side = (club, opp, n) => {
    const P = squad(club), O = squad(opp);
    for (let k = 0; k < n; k++) {
      const m = 1 + Math.floor(Math.random() * 40);
      if (Math.random() < 0.04) { ev.push({ c: club, s: rosterName(O.names, pickWeighted(O.aw, -1)), a: null, og: true, m }); continue; }
      const si = pickWeighted(P.sw, -1);
      const ai = Math.random() < 0.6 ? pickWeighted(P.aw, si) : -1;
      ev.push({ c: club, s: rosterName(P.names, si), a: ai >= 0 ? rosterName(P.names, ai) : null, og: false, m });
    }
  };
  side(g.h, g.a, g.gh);
  side(g.a, g.h, g.ga);
  return ev.sort((x, y) => x.m - y.m);
}

function eventText(e) {
  return `${e.m}' ${e.s}` + (e.og ? ' (ET)' : e.a ? ` (${e.a})` : '');
}

// Spielpaarung mit Ergebnis; darunter die Torschützen beider Seiten
function fixtureItem(g, withResult, club) {
  const mine = g.h === club || g.a === club;
  const item = el('div', 'fxi' + (mine ? ' me' : ''));
  const row = el('div', 'fx');
  const res = withResult && g.gh !== null ? `${g.gh} : ${g.ga}` : '–';
  row.append(el('span', '', clubById(g.h).name), el('span', 'res', res), el('span', '', clubById(g.a).name));
  item.append(row);
  if (withResult && g.ev && g.ev.length) {
    const line = el('div', 'fxev');
    line.append(
      el('span', '', g.ev.filter((e) => e.c === g.h).map(eventText).join(', ')),
      el('span', '', g.ev.filter((e) => e.c === g.a).map(eventText).join(', ')),
    );
    item.append(line);
  }
  if (withResult && g.pen) item.append(el('div', 'fxev pen', `Elfmeterschießen ${g.pen[0]} : ${g.pen[1]}`));
  return item;
}

// Torschützenliste: Tore, Vorlagen, Scorerpunkte (Eigentore zählen nicht)
function scorerRows(games) {
  const map = new Map();
  const row = (club, name) => {
    const k = club + '|' + name;
    if (!map.has(k)) map.set(k, { club, name, g: 0, a: 0 });
    return map.get(k);
  };
  games.forEach((g) => (g.ev || []).forEach((e) => {
    if (!clubById(e.c)) return;
    if (!e.og && e.s) row(e.c, e.s).g++;
    if (e.a) row(e.c, e.a).a++;
  }));
  return [...map.values()].sort((x, y) => y.g - x.g || (y.g + y.a) - (x.g + x.a) || x.name.localeCompare(y.name));
}

function scorerTable(games, club, limit = 15) {
  const box = el('div');
  const rows = scorerRows(games);
  box.append(el('h3', 'sidehead', 'Torschützenliste'));
  if (!rows.length) { box.append(el('p', 'lnote', 'Noch keine Tore gefallen.')); return box; }
  const tbl = el('table', 'ltable');
  const head = el('tr');
  [['Pl.', ''], ['Spieler', 'tn'], ['Mannschaft', 'tn opt'], ['Tore', ''], ['Vorl.', ''], ['Pkt', '']].forEach(([t, c]) => head.append(el('th', c, t)));
  const thead = el('thead'); thead.append(head); tbl.append(thead);
  const tbody = el('tbody');
  let place = 0, prev = null;
  rows.slice(0, limit).forEach((r, i) => {
    if (!prev || prev.g !== r.g || prev.g + prev.a !== r.g + r.a) place = i + 1;
    prev = r;
    const c = clubById(r.club);
    const tr = el('tr', r.club === club ? 'me' : '');
    const name = el('td', 'tn', r.name);
    name.style.setProperty('--c', readableColor(c.color));
    tr.append(el('td', '', `${place}.`), name, el('td', 'tn plain opt', c.name), el('td', 'pk', r.g), el('td', '', r.a), el('td', '', r.g + r.a));
    tbody.append(tr);
  });
  tbl.append(tbody);
  box.append(tbl);
  if (rows.length > limit) box.append(el('p', 'lnote', `Top ${limit} von ${rows.length} Spielern mit Tor oder Vorlage.`));
  return box;
}

// Umschalter zwischen zwei Ansichten (z. B. Tabelle / Torschützen)
function viewTabs(items, current, onPick) {
  const seg = el('div', 'seg vtabs');
  items.forEach(([key, label]) => {
    const b = el('button', 'seg-btn' + (current === key ? ' on' : ''), label);
    b.type = 'button';
    b.setAttribute('aria-pressed', current === key ? 'true' : 'false');
    b.addEventListener('click', () => onPick(key));
    seg.append(b);
  });
  return seg;
}
