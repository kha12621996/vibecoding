// Hallenkick – Auswechselspieler: bis zu drei pro Mannschaft (im Editor angelegt).
// Gewechselt wird im Pausenmenü oder zur Halbzeit. Jede Partie hat ihre eigene Aufstellung
// (state.lineup), die gespeicherten Mannschaften bleiben dabei unverändert.
// Kondition: Spieler auf dem Feld werden müde und etwas langsamer, die Bank erholt sich.
const MAX_BENCH = 3;
let subSel = -1;   // gewählter Platz auf dem Feld (0 = Torwart … 4) oder -1

// Aufstellung der Partie aus den aktuellen Namen (freie Partie, Liga oder Turnier)
function buildLineup() {
  const N = curNames();
  const team = (t) => {
    const players = (N.players[t] || []).slice(0, 5);
    while (players.length < 5) players.push(DEFAULT_PLAYERS[players.length]);
    const g = ((N.genders && N.genders[t]) || []).slice(0, 5);
    while (g.length < 5) g.push('m');
    const bench = ((N.bench && N.bench[t]) || []).filter(Boolean).slice(0, MAX_BENCH);
    const bg = ((N.benchGenders && N.benchGenders[t]) || []).slice(0, bench.length);
    while (bg.length < bench.length) bg.push('m');
    const sk = [0, 1, 2, 3, 4].map((i) => skinIdx(((N.skins && N.skins[t]) || [])[i], DEFAULT_SKINS[i]));
    const bs = bench.map((_, i) => skinIdx(((N.benchSkins && N.benchSkins[t]) || [])[i], DEFAULT_BENCH_SKINS[i]));
    return { roster: players.concat(bench), genders: g.concat(bg), skins: sk.concat(bs) };
  };
  const a = team(0), b = team(1);
  state.lineup = {
    roster: [a.roster, b.roster],          // Index 0–4: Startelf, ab 5: Bank
    genders: [a.genders, b.genders],
    skins: [a.skins, b.skins],
    onField: [[0, 1, 2, 3, 4], [0, 1, 2, 3, 4]], // Platz → Kaderindex
    stamina: [a.roster.map(() => 1), b.roster.map(() => 1)],
    pending: [],                           // Wechsel-Meldungen fürs Weiterspielen
  };
  state.halftime = false;
}

function hasBench(t) {
  const L = state.lineup;
  return !!L && state.matchActive && L.roster[t].length > 5;
}

function benchOf(t) {
  const L = state.lineup;
  return L.roster[t].map((_, r) => r).filter((r) => !L.onField[t].includes(r));
}

// Kaderindex eines Spielers auf dem Feld (-1 ohne laufende Partie)
function lineupIdx(p) {
  const L = state.lineup;
  return L && state.matchActive ? L.onField[p.team][p.idx] : -1;
}

// Tempo-Faktor aus der Kondition: frisch 100 %, ganz erschöpft 70 %
function staminaFactor(p) {
  const r = lineupIdx(p);
  if (r < 0) return 1;
  return 0.7 + 0.3 * state.lineup.stamina[p.team][r];
}

// Kondition sinkt auf dem Feld (beim Laufen stärker, Torwart kaum), die Bank erholt sich.
// Bezogen auf die Spielzeit: am Ende einer Partie ohne Wechsel bleibt etwa die Hälfte übrig.
function tickStamina(dt) {
  const L = state.lineup;
  if (!L) return;
  const total = 2 * HALF_TIME;
  state.players.forEach((p) => {
    const r = L.onField[p.team][p.idx];
    const moving = Math.hypot(p.vx, p.vy) > 60;
    const rate = (p.gk ? 0.15 : moving ? 0.75 : 0.35) / total;
    L.stamina[p.team][r] = Math.max(0.15, L.stamina[p.team][r] - rate * dt);
  });
  [0, 1].forEach((t) => benchOf(t).forEach((r) => {
    L.stamina[t][r] = Math.min(1, L.stamina[t][r] + (0.8 / total) * dt);
  }));
}

// Wechsel: Bankspieler r kommt auf Platz slot
function substitute(t, slot, r) {
  const L = state.lineup;
  const out = L.onField[t][slot];
  L.onField[t][slot] = r;
  return { in: L.roster[t][r], out: L.roster[t][out] };
}

// CPU wechselt zur Halbzeit bis zu zwei müde Feldspieler gegen deutlich frischere aus
function cpuSubs() {
  if (!hasBench(1)) return [];
  const L = state.lineup, msgs = [];
  const fresh = benchOf(1).sort((a, b) => L.stamina[1][b] - L.stamina[1][a]);
  const tired = [1, 2, 3, 4].sort((a, b) => L.stamina[1][L.onField[1][a]] - L.stamina[1][L.onField[1][b]]);
  for (const slot of tired) {
    if (!fresh.length || msgs.length >= 2) break;
    if (L.stamina[1][fresh[0]] - L.stamina[1][L.onField[1][slot]] < 0.12) break;
    const s = substitute(1, slot, fresh.shift());
    msgs.push(`${s.in} für ${s.out}`);
  }
  return msgs;
}

// Halbzeit (aus tickClock): mit eigener Bank Wechsel-Bildschirm, sonst geht es direkt weiter
function halftimeBreak() {
  resetPositions(1);
  const cpu = cpuSubs();
  const score = `Halbzeitstand ${state.score[0]} : ${state.score[1]}`;
  if (!hasBench(0)) {
    cpu.forEach((m) => state.lineup.pending.push(`${teamName(1)}: ${m}`));
    flushSubPopups();
    state.running = true;
    return;
  }
  state.halftime = true;
  state.running = true;
  state.paused = true;
  openSubs(cpu.length ? `${score} · ${teamName(1)} wechselt: ${cpu.join(', ')}` : score);
}

function startSecondHalf() {
  state.halftime = false;
  const L = state.lineup;
  if (L) L.stamina = L.stamina.map((a) => a.map((s) => Math.min(1, s + 0.15))); // Pause tut allen gut
  resetPositions(1);
  resumeGame();
}

function flushSubPopups() {
  const L = state.lineup;
  if (!L) return;
  L.pending.forEach((m) => popup('WECHSEL: ' + m, '#FFFFFF'));
  L.pending = [];
}

// --- Wechsel-Bildschirm -----------------------------------------------------
function openSubs(text) {
  openMenu(state.halftime ? 'HALBZEIT' : 'AUSWECHSELN', text || teamName(0));
  $('menu').classList.add('hidden');
  $('subs').classList.remove('hidden');
  $('overlay').classList.add('compact');
  subSel = -1;
  $('subsStatus').textContent = 'Erst einen Spieler auf dem Feld antippen, dann einen von der Bank.';
  $('subsStatus').className = 'lnote';
  renderSubs();
}

function subRow(tag, r, selected, onClick) {
  const L = state.lineup;
  const st = L.stamina[0][r];
  const b = el('button', 'subrow' + (selected ? ' on' : ''));
  b.type = 'button';
  b.setAttribute('aria-pressed', selected ? 'true' : 'false');
  const bar = el('span', 'subbar');
  const fill = el('span', 'subfill' + (st < 0.5 ? ' low' : st < 0.75 ? ' mid' : ''));
  fill.style.width = Math.round(st * 100) + '%';
  bar.append(fill);
  const name = (L.roster[0][r] || '') + (L.genders[0][r] === 'f' ? ' (w)' : '');
  b.append(el('span', 'subpos', tag), el('span', 'subname', name), bar, el('span', 'subpct', Math.round(st * 100) + ' %'));
  b.setAttribute('aria-label', `${name}, Kondition ${Math.round(st * 100)} Prozent`);
  b.addEventListener('click', onClick);
  return b;
}

function renderSubs() {
  const L = state.lineup, body = $('subsBody'), btns = $('subsBtns');
  body.innerHTML = ''; btns.innerHTML = '';
  const wrap = el('div', 'subwrap');
  const field = el('div');
  field.append(el('h3', 'sidehead', 'Auf dem Feld'));
  L.onField[0].forEach((r, slot) => field.append(subRow(slot === 0 ? 'TW' : String(slot + 1), r, slot === subSel, () => {
    subSel = subSel === slot ? -1 : slot;
    $('subsStatus').textContent = subSel < 0 ? 'Erst einen Spieler auf dem Feld antippen, dann einen von der Bank.'
      : `${L.roster[0][L.onField[0][subSel]]} ausgewählt – jetzt den Spieler von der Bank antippen.`;
    $('subsStatus').className = 'lnote';
    renderSubs();
  })));
  const bench = el('div');
  bench.append(el('h3', 'sidehead', 'Auf der Bank'));
  benchOf(0).forEach((r) => bench.append(subRow('Bank', r, false, () => {
    if (subSel < 0) {
      $('subsStatus').textContent = 'Erst einen Spieler auf dem Feld antippen.';
      $('subsStatus').className = 'lnote err';
      return;
    }
    const s = substitute(0, subSel, r);
    L.pending.push(`${s.in} kommt für ${s.out}`);
    $('subsStatus').textContent = `Wechsel: ${s.in} kommt für ${s.out}.`;
    $('subsStatus').className = 'lnote ok';
    subSel = -1;
    renderSubs();
  })));
  bench.append(el('p', 'lnote', 'Balken = Kondition. Müde Spieler sind langsamer, auf der Bank erholen sie sich.'));
  wrap.append(field, bench);
  body.append(wrap);

  if (state.halftime) {
    btns.append(btn('2. Halbzeit anpfeifen', startSecondHalf));
  } else {
    btns.append(btn('Zurück zur Pause', openPause), btn('Weiterspielen', resumeGame));
  }
}

$('subBtn').addEventListener('click', () => openSubs());
