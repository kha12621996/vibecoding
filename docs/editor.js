// Hallenkick – Editor: neue Mannschaften anlegen, bestehende umbenennen und Kader ändern.
// Gespeichert wird erst mit "Speichern"; die Daten liegen im Browser (clubStore in clubs.js).
const MAX_CLUBS = 16;
const TEAM_NAME_MAX = 22;
const PLAYER_NAME_MAX = 14;
// Trikotfarben ohne Rasengrün und ohne das Gelb der Torhüter
const PALETTE = ['#FF2D95', '#2BA8FF', '#FF8A00', '#E10600', '#8E5BFF', '#00D1C1', '#A9B4C2', '#FFFFFF', '#111111', '#1E3A8A', '#8B4513', '#FF6F91', '#C77DFF'];
const NEW_ID = '__new';

let edSel = null;      // gewählte Mannschaft (id) oder NEW_ID
let edDraft = null;    // { name, color, players[5] } – Entwurf des Formulars
let edDirty = false;   // ungespeicherte Änderungen
let edArmed = '';      // Aktion, die auf den zweiten Klick wartet

function edLoad(id) {
  edSel = id;
  edDirty = false;
  edArmed = '';
  if (id === NEW_ID) {
    const used = new Set(CLUBS.map((c) => c.color.toUpperCase()));
    edDraft = { name: '', color: PALETTE.find((c) => !used.has(c)) || PALETTE[0], players: ['', '', '', '', ''], genders: MALE5(),
      skins: defaultSkins(), bench: ['', '', ''], benchGenders: ['m', 'm', 'm'], benchSkins: DEFAULT_BENCH_SKINS.slice() };
  } else {
    const c = clubById(id);
    edDraft = { name: c.name, color: c.color, players: c.players.slice(0, 5), genders: (c.genders || MALE5()).slice(0, 5) };
    while (edDraft.players.length < 5) edDraft.players.push('');
    while (edDraft.genders.length < 5) edDraft.genders.push('m');
    edDraft.bench = (c.bench || []).slice(0, 3);
    edDraft.benchGenders = (c.benchGenders || []).slice(0, edDraft.bench.length);
    while (edDraft.benchGenders.length < edDraft.bench.length) edDraft.benchGenders.push('m');
    while (edDraft.bench.length < 3) { edDraft.bench.push(''); edDraft.benchGenders.push('m'); }
    edDraft.skins = [0, 1, 2, 3, 4].map((i) => skinIdx((c.skins || [])[i], DEFAULT_SKINS[i]));
    edDraft.benchSkins = [0, 1, 2].map((i) => skinIdx((c.benchSkins || [])[i], DEFAULT_BENCH_SKINS[i]));
  }
}

function edStatus(text, kind = '') {
  const s = $('edStatus');
  s.textContent = text;
  s.className = 'lnote' + (kind ? ' ' + kind : '');
}

function edMarkDirty() {
  edDirty = true;
  edArmed = '';
  edStatus('Nicht gespeichert.');
}

// Klick, der ungespeicherte Änderungen verwerfen würde: erst beim zweiten Klick ausführen
function edGuard(key, run) {
  if (edDirty && edArmed !== key) {
    edArmed = key;
    edStatus('Ungespeicherte Änderungen. Nochmal klicken, um sie zu verwerfen.', 'err');
    return;
  }
  run();
}

// --- Anzeige -------------------------------------------------------------
function renderEditor() {
  renderEdList();
  renderEdForm();
  renderEdBtns();
}

function renderEdList() {
  const g = $('edList');
  g.innerHTML = '';
  CLUBS.forEach((c) => {
    const sel = edSel === c.id;
    const b = mk('button', 'pick' + (sel ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('aria-pressed', sel ? 'true' : 'false');
    b.style.setProperty('--c', readableColor(c.color));
    const name = el('span', 'pname', c.name);
    if (!isDefaultClub(c.id)) name.append(el('span', 'edtag', 'eigene'));
    else if (clubStore.edits[c.id]) name.append(el('span', 'edtag', 'geändert'));
    b.append(el('span', 'cur', sel ? '▶' : ''), name);
    b.addEventListener('click', () => {
      if (edSel === c.id) return;
      edGuard('switch:' + c.id, () => { edLoad(c.id); edStatus(''); renderEditor(); });
    });
    g.append(b);
  });
  const add = el('button', 'edadd' + (edSel === NEW_ID ? ' on' : ''), '+ Neue Mannschaft');
  add.type = 'button';
  add.disabled = CLUBS.length >= MAX_CLUBS;
  if (add.disabled) add.title = `Höchstens ${MAX_CLUBS} Mannschaften`;
  add.addEventListener('click', () => {
    if (edSel === NEW_ID) return;
    edGuard('switch:new', () => { edLoad(NEW_ID); edStatus('Name, Farbe und Spieler eintragen, dann speichern.'); renderEditor(); });
  });
  g.append(add);
}

function edField(label, value, max, onInput) {
  const wrap = mk('label', 'tfield');
  const inp = mk('input');
  inp.type = 'text';
  inp.maxLength = max;
  inp.value = value;
  inp.addEventListener('input', () => { onInput(inp.value); edMarkDirty(); });
  wrap.append(el('span', '', label), inp);
  return wrap;
}

// Spielerfeld: Name, Umschalter männlich/weiblich und darunter die Hautfarbe der Figur.
// kind 'p' = Startfünf (i 0–4, 0 = Torwart), 'b' = Auswechselspieler (i 0–2, optional)
function edPlayerField(i, kind = 'p') {
  const names = kind === 'b' ? edDraft.bench : edDraft.players;
  const gens = kind === 'b' ? edDraft.benchGenders : edDraft.genders;
  const skins = kind === 'b' ? edDraft.benchSkins : edDraft.skins;
  const label = kind === 'b'
    ? (g) => (g === 'f' ? 'Auswechselspielerin ' : 'Auswechselspieler ') + (i + 1)
    : (g) => (i === 0 ? (g === 'f' ? 'Torhüterin' : 'Torwart') : (g === 'f' ? 'Feldspielerin ' : 'Feldspieler ') + (i + 1));
  const wrap = el('div', 'tfield');
  const cap = el('span', '', label(gens[i]));
  cap.id = `ed${kind}-${i}`;
  const row = el('div', 'prow2');
  const inp = mk('input');
  inp.type = 'text';
  inp.maxLength = PLAYER_NAME_MAX;
  inp.value = names[i];
  if (kind === 'b') inp.placeholder = 'leer = kein Spieler';
  inp.setAttribute('aria-labelledby', cap.id);
  inp.addEventListener('input', () => { names[i] = inp.value; edMarkDirty(); });
  const seg = el('div', 'gtoggle');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', 'Figur');
  [['m', 'Mann'], ['f', 'Frau']].forEach(([g, text]) => {
    const b = el('button', 'gbtn' + (gens[i] === g ? ' on' : ''), text);
    b.type = 'button';
    b.setAttribute('aria-pressed', gens[i] === g ? 'true' : 'false');
    b.addEventListener('click', () => {
      if (gens[i] === g) return;
      gens[i] = g;
      seg.querySelectorAll('.gbtn').forEach((x) => {
        const on = x === b;
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      cap.textContent = label(g);
      edMarkDirty();
    });
    seg.append(b);
  });
  row.append(inp, seg);
  // Hautfarbe: vier Farbfelder
  const sk = el('div', 'skinrow');
  sk.setAttribute('role', 'group');
  sk.setAttribute('aria-label', 'Hautfarbe');
  sk.append(el('span', 'skinlbl', 'Hautfarbe'));
  SKIN_TONES.forEach((tone, k) => {
    const b = mk('button', 'skin' + (skins[i] === k ? ' on' : ''));
    b.type = 'button';
    b.style.setProperty('--c', tone.c);
    b.title = tone.n;
    b.setAttribute('aria-label', 'Hautfarbe ' + tone.n);
    b.setAttribute('aria-pressed', skins[i] === k ? 'true' : 'false');
    b.addEventListener('click', () => {
      if (skins[i] === k) return;
      skins[i] = k;
      sk.querySelectorAll('.skin').forEach((x, j) => {
        x.classList.toggle('on', j === k);
        x.setAttribute('aria-pressed', j === k ? 'true' : 'false');
      });
      edMarkDirty();
    });
    sk.append(b);
  });
  wrap.append(cap, row, sk);
  return wrap;
}

function renderEdForm() {
  const f = $('edForm');
  f.innerHTML = '';
  const form = el('div', 'edform');
  const head = el('h3', 'sidehead', edSel === NEW_ID ? 'Neue Mannschaft' : 'Mannschaft bearbeiten');
  form.append(head);
  form.append(edField('Mannschaftsname', edDraft.name, TEAM_NAME_MAX, (v) => { edDraft.name = v; }));

  // Trikotfarbe: Vorschläge plus freie Farbwahl
  const colWrap = mk('div', 'tfield');
  colWrap.append(el('span', '', 'Trikotfarbe'));
  const sw = el('div', 'swatches');
  const custom = mk('input');
  const paint = () => {
    sw.querySelectorAll('.sw').forEach((b) => b.classList.toggle('on', b.dataset.c.toUpperCase() === edDraft.color.toUpperCase()));
    custom.value = edDraft.color.length === 7 ? edDraft.color : '#FF2D95';
  };
  PALETTE.forEach((c) => {
    const b = mk('button', 'sw');
    b.type = 'button';
    b.dataset.c = c;
    b.style.setProperty('--c', c);
    b.setAttribute('aria-label', 'Farbe ' + c);
    b.addEventListener('click', () => { edDraft.color = c; paint(); edMarkDirty(); });
    sw.append(b);
  });
  custom.type = 'color';
  custom.setAttribute('aria-label', 'Eigene Farbe');
  custom.addEventListener('input', () => { edDraft.color = custom.value.toUpperCase(); paint(); edMarkDirty(); });
  sw.append(custom);
  colWrap.append(sw);
  form.append(colWrap);
  paint();

  const pg = el('div', 'edplayers');
  for (let i = 0; i < 5; i++) {
    pg.append(edPlayerField(i));
  }
  form.append(pg);
  const bh = el('h4', 'edbench-h', 'Auswechselspieler');
  bh.append(el('small', '', 'optional, bis zu 3 – Wechsel in der Pause oder zur Halbzeit'));
  form.append(bh);
  const bg = el('div', 'edplayers');
  for (let i = 0; i < 3; i++) bg.append(edPlayerField(i, 'b'));
  form.append(bg);
  f.append(form);
}

function renderEdBtns() {
  const g = $('edBtns');
  g.innerHTML = '';
  if (edSel !== NEW_ID && !isDefaultClub(edSel)) {
    g.append(btn(edArmed === 'delete' ? 'Wirklich löschen?' : 'Mannschaft löschen', edDelete));
  } else if (edSel !== NEW_ID && clubStore.edits[edSel]) {
    g.append(btn(edArmed === 'reset' ? 'Wirklich zurücksetzen?' : 'Standard wiederherstellen', edReset));
  }
  g.append(btn('Zurück ins Menü', () => edGuard('back', closeEditor)));
  g.append(btn('Speichern', edSave));
}

// --- Aktionen ------------------------------------------------------------
function edSave() {
  const name = edDraft.name.trim().replace(/\s+/g, ' ');
  if (!name) { edStatus('Bitte einen Mannschaftsnamen eingeben.', 'err'); return; }
  const dup = CLUBS.find((c) => c.id !== edSel && c.name.toLowerCase() === name.toLowerCase());
  if (dup) { edStatus(`Den Namen „${name}“ gibt es schon.`, 'err'); return; }
  const color = /^#[0-9A-Fa-f]{6}$/.test(edDraft.color) ? edDraft.color.toUpperCase() : PALETTE[0];
  const genders = edDraft.genders.map((g) => (g === 'f' ? 'f' : 'm'));
  const players = edDraft.players.map((p, i) => p.trim().replace(/\s+/g, ' ') || (genders[i] === 'f' ? DEFAULT_PLAYERS_F : DEFAULT_PLAYERS)[i]);
  // Bank: nur ausgefüllte Felder, Reihenfolge bleibt
  const bench = [], benchGenders = [], benchSkins = [];
  edDraft.bench.forEach((n, i) => {
    const v = n.trim().replace(/\s+/g, ' ');
    if (v) { bench.push(v); benchGenders.push(edDraft.benchGenders[i] === 'f' ? 'f' : 'm'); benchSkins.push(skinIdx(edDraft.benchSkins[i], DEFAULT_BENCH_SKINS[i])); }
  });
  const skins = edDraft.skins.map((v, i) => skinIdx(v, DEFAULT_SKINS[i]));
  const data = { name, color, players, genders, skins, bench, benchGenders, benchSkins };

  let id = edSel;
  if (id === NEW_ID) {
    id = 'c' + Date.now().toString(36);
    clubStore.custom.push({ id, ...data });
  } else if (isDefaultClub(id)) {
    const d = DEFAULT_CLUBS.find((c) => c.id === id);
    const same = d.name === name && d.color.toUpperCase() === color && d.players.every((p, i) => p === players[i]) && genders.every((g) => g === 'm') && bench.length === 0 && skins.every((v, i) => v === DEFAULT_SKINS[i]);
    if (same) delete clubStore.edits[id];
    else clubStore.edits[id] = data;
  } else {
    const i = clubStore.custom.findIndex((c) => c.id === id);
    clubStore.custom[i] = { id, ...data };
  }
  saveClubStore();
  rebuildClubs();
  syncSelectedClubs(id);
  edLoad(id);
  renderEditor();
  edStatus(`„${name}“ gespeichert.`, 'ok');
}

function edDelete() {
  const c = clubById(edSel);
  if (league && league.teams.includes(edSel)) {
    edStatus(`„${c.name}“ spielt in der gespeicherten Liga-Saison mit. Lösche zuerst die Saison im Ligamodus.`, 'err');
    return;
  }
  if (cup && cup.teams.includes(edSel)) {
    edStatus(`„${c.name}“ spielt im gespeicherten Turnier mit. Brich zuerst das Turnier ab.`, 'err');
    return;
  }
  if (edArmed !== 'delete') { edArmed = 'delete'; renderEdBtns(); edStatus('Zum Löschen nochmal klicken.', 'err'); return; }
  clubStore.custom = clubStore.custom.filter((x) => x.id !== edSel);
  saveClubStore();
  rebuildClubs();
  syncSelectedClubs(c.id);
  edLoad(CLUBS[0].id);
  renderEditor();
  edStatus(`„${c.name}“ gelöscht.`, 'ok');
}

function edReset() {
  if (edArmed !== 'reset') { edArmed = 'reset'; renderEdBtns(); edStatus('Zum Zurücksetzen nochmal klicken.', 'err'); return; }
  delete clubStore.edits[edSel];
  saveClubStore();
  rebuildClubs();
  syncSelectedClubs(edSel);
  edLoad(edSel);
  renderEditor();
  edStatus(`„${clubById(edSel).name}“ ist wieder im Originalzustand.`, 'ok');
}

function openEditor() {
  edLoad(state.names.club[0] && clubById(state.names.club[0]) ? state.names.club[0] : CLUBS[0].id);
  openMenu('EDITOR', 'Mannschaften anlegen und bearbeiten');
  $('menu').classList.add('hidden');
  $('editor').classList.remove('hidden');
  $('overlay').classList.add('compact');
  edStatus('');
  renderEditor();
}

function closeEditor() {
  $('editor').classList.add('hidden');
  openMenu('HALLENKICK', 'Hauptmenü');
}

$('editorBtn').addEventListener('click', openEditor);
