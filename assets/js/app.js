/*
 * Platzreservierung – statische Version.
 * Reines Vanilla-JS ohne Abhängigkeiten. Belegung ist ein Beispieldatenbestand,
 * der relativ zum heutigen Datum deterministisch erzeugt wird.
 */
(function () {
  'use strict';

  var CONFIG = { maxDays: 20 };

  // ---------- Hilfsfunktionen ----------
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function key(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function wdName(d) { return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()]; }
  function fmt(d) { return wdName(d) + ', ' + p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.' + d.getFullYear(); }
  function fmtShort(d) { return wdName(d) + ', ' + p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.'; }
  function isWk(d) { var g = d.getDay(); return g === 0 || g === 6; }
  function initials(n) { var p = n.split(' '); return (p[0][0] + p[p.length - 1][0]).toUpperCase(); }
  function maxDays() { var m = parseInt(CONFIG.maxDays, 10); return (m >= 1 && m <= 60) ? m : 20; }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var now = new Date();
  var TODAY = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  function dateAt(i) { return new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + i); }
  function idxOf(k) { var p = k.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); return Math.round((d - TODAY) / 86400000); }

  var ICON = {
    left: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"></path></svg>',
    right: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"></path></svg>',
    check: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"></path></svg>',
    minus: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"></path></svg>',
    plus: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>',
    close: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg>',
    closeSm: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg>',
    cal: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16"></rect><path d="M3 10h18M8 3v4M16 3v4"></path></svg>',
    multi: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect><path d="M14 17.5h7M17.5 14v7"></path></svg>',
    search: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#55595d" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg>'
  };

  // ---------- Stammdaten ----------
  function buildData() {
    var ME = 'Kha Nguyen';
    var TEAM = {
      FK: { label: 'FK-Büro', fill: '#f6e3e5' },
      Pool: { label: 'Pool', fill: '#e3e4e8' },
      '1110': { label: '1110', fill: '#cfe0a6' },
      '1130': { label: '1130', fill: '#bde8c9' },
      '1140': { label: '1140', fill: '#e6eddb' },
      '1150': { label: '1150', fill: '#d9f0e0' },
      '1160': { label: '1160', fill: '#ecf8de' },
      '1210': { label: '1210', fill: '#fdf2d8' },
      '1220': { label: '1220', fill: '#efd98f' },
      '1280': { label: '1280/1290', fill: '#f8cfb0' },
      '1913': { label: '1913', fill: '#cbe5f0' },
      ZUS: { label: 'ZUS', fill: '#b9dfea' }
    };
    // [id, Beschriftung, x, y, w, h, Art/Team, Anzahl Plätze, Fenster]
    var raw2 = [
      ['A.212', 'A.212', 0, 0, 100, 100, '1210', 2, true],
      ['T1', 'Treppe', 100, 0, 60, 100, 'core', 0],
      ['WC1', 'WC', 180, 0, 80, 100, 'core', 0],
      ['A.209', 'Technik A.209', 260, 0, 60, 100, 'core', 0],
      ['A.207', 'A.207', 320, 0, 120, 100, '1280', 4, true],
      ['226', '226', 440, 0, 120, 100, '1913', 4, true],
      ['225', 'Besprechung 225 · Schurwald · 6 Plätze', 560, 0, 130, 100, 'meet', 0],
      ['223', 'Technik 223', 690, 0, 60, 100, 'core', 0],
      ['220', 'Besprechung 220 · Schwarzwald · 10 Plätze', 750, 0, 170, 100, 'meet', 0],
      ['218', 'Lounge 218', 920, 0, 70, 100, 'lounge', 0],
      ['217', '217', 990, 0, 80, 100, 'Pool', 2, true],
      ['216', '216', 1070, 0, 90, 100, '1110', 4, true],
      ['T2', 'Treppe', 1160, 0, 80, 100, 'core', 0],
      ['A.266', 'A.266', 20, 120, 110, 80, '1210', 2, true],
      ['A.265', 'A.265', 20, 200, 110, 100, '1220', 4, true],
      ['A.264', 'A.264', 20, 300, 110, 80, '1220', 3, true],
      ['A.263', 'Besprechung A.263 · Rehmann', 20, 380, 110, 70, 'meet', 0],
      ['A.262', 'A.262', 20, 450, 110, 60, 'Pool', 2, true],
      ['A.261', 'A.261', 20, 510, 110, 70, '1280', 3, true],
      ['A.280', 'FK-Büro A.280', 150, 120, 110, 60, 'FK', 1, false],
      ['A.281', 'A.281', 150, 180, 110, 110, '1220', 4, false],
      ['A.282', 'A.282', 150, 290, 110, 100, '1220', 4, false],
      ['A.283', 'A.283', 150, 390, 110, 100, '1220', 4, false],
      ['A.285', 'Lounge A.285', 150, 490, 110, 90, 'lounge', 0],
      ['297', 'FK-Büro 297', 480, 120, 110, 60, 'FK', 1, false],
      ['296', '296', 480, 180, 110, 100, '1140', 4, false],
      ['294', '294', 480, 280, 110, 90, '1140', 4, false],
      ['293', 'Fokus 293', 480, 370, 110, 40, 'core', 0],
      ['291', '291', 480, 410, 110, 100, '1130', 4, true],
      ['290', 'Besprechung 290 · Silberkopf', 480, 510, 110, 70, 'meet', 0],
      ['288', '288', 610, 120, 110, 100, 'Pool', 4, true],
      ['287', '287', 610, 220, 110, 100, '1150', 4, true],
      ['286', '286', 610, 320, 110, 90, '1150', 4, true],
      ['284', '284', 610, 410, 110, 100, '1130', 4, true],
      ['283', 'Poolbox 283', 610, 510, 110, 70, 'Pool', 2, true],
      ['A.250', 'A.250', 0, 600, 110, 100, '1280', 4, true],
      ['T3', 'Treppe', 110, 600, 60, 100, 'core', 0],
      ['A.258', 'Teeküche A.258', 180, 600, 80, 100, 'core', 0],
      ['A.257', 'Technik', 260, 600, 60, 100, 'core', 0],
      ['BR', 'Betriebsrat', 320, 600, 100, 100, 'core', 0],
      ['230', '230', 420, 600, 110, 100, '1280', 4, true],
      ['231', '231', 530, 600, 100, 100, 'Pool', 4, true],
      ['232', 'Technik 232', 630, 600, 60, 100, 'core', 0],
      ['233', '233', 690, 600, 110, 100, '1130', 4, true],
      ['234', '234', 800, 600, 80, 100, '1130', 2, true],
      ['235', 'Lounge 235', 880, 600, 70, 100, 'lounge', 0],
      ['236', '236', 950, 600, 90, 100, 'Pool', 4, true],
      ['237', '237', 1040, 600, 100, 100, '1160', 4, true],
      ['238', 'Besprechung 238 · Killesberg', 1140, 600, 100, 100, 'meet', 0]
    ];
    var raw3 = [
      ['A.350', 'A.350', 0, 0, 210, 220, 'ZUS', 4, true],
      ['T4', 'Treppe', 210, 0, 120, 220, 'core', 0],
      ['WC3', 'WC', 410, 0, 180, 220, 'core', 0],
      ['S3', 'Schacht', 590, 0, 55, 220, 'core', 0],
      ['N1', 'Nebenraum', 645, 0, 110, 220, 'core', 0],
      ['N2', 'Nebenraum', 755, 0, 105, 220, 'core', 0],
      ['A.354', 'A.354', 860, 0, 100, 220, 'Pool', 1, true],
      ['A.360', 'FK-Büro A.360', 0, 300, 170, 210, 'FK', 1, true],
      ['A.359', 'A.359', 170, 300, 160, 210, 'ZUS', 2, true],
      ['A.358', 'A.358', 330, 300, 155, 210, 'ZUS', 2, true],
      ['A.357', 'A.357', 485, 300, 160, 210, 'ZUS', 4, true],
      ['A.356', 'A.356', 645, 300, 155, 210, 'ZUS', 2, true],
      ['N3', 'Nebenraum', 800, 300, 160, 210, 'core', 0]
    ];
    var floorDefs = [
      { id: '2og', label: '2. OG FEL', W: 1240, H: 700, court: { x: 760, y: 120, w: 480, h: 460 }, legendBox: { x: 784, y: 380, w: 432, cols: 2 }, raw: raw2 },
      { id: '3og', label: '3. OG SÜD FEL', W: 1220, H: 510, court: null, legendBox: { x: 1010, y: 0, w: 200, cols: 1 }, raw: raw3 }
    ];

    var floors = {}, floorList = [], seats = [], seatById = {};
    floorDefs.forEach(function (fd) {
      var rooms = [], fseats = [];
      fd.raw.forEach(function (r) {
        var room = { id: r[0], label: r[1], x: r[2], y: r[3], w: r[4], h: r[5], kind: r[6], n: r[7], win: !!r[8] };
        var team = TEAM[room.kind];
        room.fill = team ? team.fill : (room.kind === 'meet' ? '#ffffff' : (room.kind === 'lounge' ? '#f4f4f8' : '#fafafa'));
        room.labelColor = room.kind === 'core' ? '#55595d' : '#000046';
        room.weight = room.kind === 'meet' ? 700 : 400;
        rooms.push(room);
        if (!room.n) return;
        var maxCols = Math.max(1, Math.floor((room.w - 8 + 6) / 36));
        var rowsFit = Math.max(1, Math.floor((room.h - 22 + 6) / 36));
        var c = (room.n === 4 && rowsFit >= 2) ? 2 : Math.min(room.n, maxCols);
        var rows = Math.ceil(room.n / c);
        var gw = c * 30 + (c - 1) * 6, gh = rows * 30 + (rows - 1) * 6;
        var sx = room.x + Math.round((room.w - gw) / 2);
        var sy = room.y + 22 + Math.max(0, Math.round((room.h - 22 - gh) / 2));
        for (var k = 0; k < room.n; k++) {
          var num = k + 1;
          var props = ['Standard'];
          if (room.win) props.push('Fenster-Platz');
          if (num % 2 === 0) props.push('Doppelmonitor');
          if (num === 1) props.push('Höhenverstellbar');
          var seat = {
            id: room.id + '-' + num, num: num, room: room.id, floor: fd.id, floorLabel: fd.label,
            kind: room.kind, team: team ? team.label : '', fixed: room.kind === 'FK',
            x: sx + (k % c) * 36, y: sy + Math.floor(k / c) * 36, props: props
          };
          seats.push(seat);
          fseats.push(seat);
          seatById[seat.id] = seat;
        }
      });
      var used = {}, hasMeet = false, hasLounge = false;
      rooms.forEach(function (rm) {
        if (TEAM[rm.kind]) used[rm.kind] = true;
        if (rm.kind === 'meet') hasMeet = true;
        if (rm.kind === 'lounge') hasLounge = true;
      });
      var legend = Object.keys(TEAM).filter(function (k) { return used[k]; })
        .map(function (k) { return { label: TEAM[k].label, fill: TEAM[k].fill }; });
      if (hasMeet) legend.push({ label: 'Besprechung', fill: '#ffffff' });
      if (hasLounge) legend.push({ label: 'Lounge', fill: '#f4f4f8' });
      floors[fd.id] = {
        id: fd.id, label: fd.label, W: fd.W, H: fd.H, court: fd.court, legendBox: fd.legendBox,
        rooms: rooms, seats: fseats, legend: legend,
        bookable: fseats.filter(function (x) { return !x.fixed; }).length
      };
      floorList.push({ value: fd.id, label: fd.label });
    });

    var people = [
      ['Anna Becker', '1220'], ['Jonas Weber', '1220'], ['Lena Hoffmann', '1220'], ['Tobias Schulz', '1220'], ['Jan Peters', '1220'],
      ['Sarah Wagner', '1210'], ['Michael Braun', '1210'], ['Paula Jung', '1210'],
      ['Julia Krüger', '1280'], ['David Zimmermann', '1280'], ['Laura Hartmann', '1280'], ['Melanie Busch', '1280'], ['Verena Albrecht', '1280'],
      ['Felix Lange', '1913'], ['Nina Schmitt', '1913'], ['Kevin Sommer', '1913'],
      ['Markus Keller', '1130'], ['Sophie Richter', '1130'], ['Daniel Wolf', '1130'], ['Christian Engel', '1130'],
      ['Katharina Neumann', '1140'], ['Simon Schwarz', '1140'], ['Theresa Kraus', '1140'],
      ['Elena Fischer', '1150'], ['Patrick Meyer', '1150'], ['Miriam Koch', '1150'], ['Oliver Haas', '1150'],
      ['Stefan Bauer', '1160'], ['Carina Vogel', '1160'], ['Ines Arnold', '1160'],
      ['Lukas Frank', '1110'], ['Hannah Roth', '1110'], ['Benjamin Graf', '1110'], ['Ralf Ziegler', '1110'],
      ['Andreas Maier', 'ZUS'], ['Petra Schuster', 'ZUS'], ['Thomas Huber', 'ZUS'], ['Sabine Lehmann', 'ZUS'], ['Ute Brandt', 'ZUS']
    ].map(function (p) { return { name: p[0], team: p[1] === '1280' ? '1280/1290' : p[1], teamKey: p[1] }; });
    var teamOf = {};
    people.forEach(function (p) { teamOf[p.name] = p.team; });
    teamOf[ME] = '';

    // Beispielbelegung
    var seed = [], id = 1, ownDays = 0;
    for (var i = 1; i <= 60 && ownDays < 2; i++) {
      var dk = dateAt(i);
      if (isWk(dk)) continue;
      seed.push({ id: 'b' + (id++), seat: '291-1', date: key(dk), person: ME, bookedBy: ME, series: null });
      ownDays++;
    }
    var bookableSeats = seats.filter(function (x) { return !x.fixed; });
    for (var di = 0; di <= 60; di++) {
      var dt = dateAt(di);
      if (isWk(dt)) continue;
      var k2 = key(dt);
      var r = rng(dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate());
      var taken = {};
      seed.forEach(function (b) { if (b.date === k2) taken[b.seat] = true; });
      var order = people.slice();
      for (var s1 = order.length - 1; s1 > 0; s1--) {
        var j = Math.floor(r() * (s1 + 1)); var tmp = order[s1]; order[s1] = order[j]; order[j] = tmp;
      }
      var share = (0.55 + 0.3 * r()) * Math.max(0.15, 1 - di / 26);
      var cnt = Math.round(order.length * share);
      for (var pi = 0; pi < cnt; pi++) {
        var p = order[pi];
        var free = bookableSeats.filter(function (x) { return !taken[x.id]; });
        if (!free.length) break;
        var own = free.filter(function (x) { return x.kind === p.teamKey; });
        var pick = (own.length && r() < 0.85) ? own[Math.floor(r() * own.length)] : free[Math.floor(r() * free.length)];
        taken[pick.id] = true;
        seed.push({ id: 'b' + (id++), seat: pick.id, date: k2, person: p.name, bookedBy: p.name, series: null });
      }
    }
    var firstIdx = 0;
    while (firstIdx < 3 && isWk(dateAt(firstIdx))) firstIdx++;

    return { me: ME, floors: floors, floorList: floorList, seats: seats, seatById: seatById, people: people, teamOf: teamOf, seed: seed, firstIdx: firstIdx };
  }

  var D = buildData();

  // ---------- Zustand ----------
  var MAX = maxDays();
  var state = {
    view: 'plan',
    floor: '2og',
    dateIdx: Math.min(MAX, D.firstIdx),
    bookings: D.seed,
    selected: null,
    panelOpen: false,
    mode: 'single',
    weekdays: {},
    untilIdx: MAX,
    bookFor: D.me,
    query: '',
    zoom: 0.8,
    toast: '',
    nextId: 1000,
    multi: false,
    multiSel: []
  };

  function setState(patch) {
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) state[k] = patch[k];
    render();
  }

  var toastTimer = null;
  function flash(msg) {
    clearTimeout(toastTimer);
    setState({ toast: msg });
    toastTimer = setTimeout(function () { setState({ toast: '' }); }, 5000);
  }

  function openSeat(id, idx) {
    var di = idx != null ? idx : state.dateIdx;
    var g = dateAt(di).getDay(), w = {};
    if (g >= 1 && g <= 5) w[g] = true;
    var st = D.seatById[id];
    setState({ view: 'plan', multi: false, multiSel: [], floor: st ? st.floor : state.floor, dateIdx: di, selected: id, panelOpen: true, mode: 'single', weekdays: w, untilIdx: MAX, bookFor: D.me });
  }

  function weekdayOf(idx) {
    var g = dateAt(idx).getDay(), w = {};
    if (g >= 1 && g <= 5) w[g] = true;
    return w;
  }

  // Termine (Tagesindizes), die der aktuelle Buchungsmodus abdeckt
  function dateIdxs() {
    var idxs = [];
    if (state.mode === 'single') { if (!isWk(dateAt(state.dateIdx))) idxs = [state.dateIdx]; }
    else {
      var until = Math.max(state.dateIdx, Math.min(MAX, state.untilIdx));
      for (var i = state.dateIdx; i <= until; i++) {
        var dt = dateAt(i);
        if (!isWk(dt) && state.weekdays[dt.getDay()]) idxs.push(i);
      }
    }
    return idxs;
  }

  function planFor(seat) {
    return dateIdxs().map(function (i) {
      var dt = dateAt(i), k = key(dt), seatB = null, perB = null;
      state.bookings.forEach(function (b) {
        if (b.date !== k) return;
        if (b.seat === seat.id) seatB = b;
        if (b.person === state.bookFor) perB = b;
      });
      var ok = !seatB;
      var status = seatB ? 'belegt von ' + seatB.person : (perB ? 'frei, zusätzlich zu ' + perB.seat : 'frei');
      return { key: k, idx: i, label: fmt(dt), ok: ok, status: status, color: ok ? '#2e7d32' : '#e22126' };
    });
  }

  // ---------- Mehrfachbuchung ----------
  function toggleMultiMode() {
    if (state.multi) { setState({ multi: false, multiSel: [] }); return; }
    setState({ multi: true, multiSel: [], panelOpen: false, selected: null, mode: 'single', weekdays: weekdayOf(state.dateIdx), untilIdx: MAX });
  }

  function toggleMulti(id) {
    var seat = D.seatById[id];
    var list = state.multiSel.slice(), pos = -1;
    list.forEach(function (e, i) { if (e.seat === id) pos = i; });
    if (pos >= 0) { list.splice(pos, 1); setState({ multiSel: list }); return; }
    var cur = dateAt(state.dateIdx), k = key(cur);
    if (seat.fixed) { flash('Platz ' + id + ' ist fest vergeben.'); return; }
    if (isWk(cur)) { flash('Am Wochenende sind keine Buchungen möglich.'); return; }
    var taken = null;
    state.bookings.forEach(function (b) { if (b.date === k && b.seat === id) taken = b; });
    if (taken) { flash('Platz ' + id + ' ist am ' + fmt(cur) + ' belegt von ' + taken.person + '.'); return; }
    list.push({ seat: id, person: D.me });
    setState({ multiSel: list });
  }

  function multiPlan() {
    var rows = [];
    var missing = state.multiSel.some(function (e) { return !e.person; });
    dateIdxs().forEach(function (i) {
      var dt = dateAt(i), k = key(dt);
      state.multiSel.forEach(function (e) {
        var seatB = null, perB = null;
        state.bookings.forEach(function (b) {
          if (b.date !== k) return;
          if (b.seat === e.seat) seatB = b;
          if (e.person && b.person === e.person) perB = b;
        });
        var ok = !!e.person && !seatB;
        var status = !e.person ? 'Person fehlt' : (seatB ? 'belegt von ' + seatB.person : e.person + (perB ? ' (zusätzlich zu ' + perB.seat + ')' : ''));
        rows.push({ key: k, seat: e.seat, person: e.person, label: fmtShort(dt) + ' · ' + e.seat, ok: ok, status: status, color: ok ? '#2e7d32' : '#e22126' });
      });
    });
    return { rows: rows, missing: missing };
  }

  function multiBook() {
    var mp = multiPlan();
    if (mp.missing) return;
    var ok = mp.rows.filter(function (r) { return r.ok; });
    if (!ok.length) return;
    var nid = state.nextId, seriesBy = {}, perSeat = {};
    ok.forEach(function (r) { perSeat[r.seat] = (perSeat[r.seat] || 0) + 1; });
    if (state.mode === 'weekly') Object.keys(perSeat).forEach(function (k) { if (perSeat[k] > 1) seriesBy[k] = 'S' + (nid++); });
    var add = ok.map(function (r) { return { id: 'n' + (nid++), seat: r.seat, date: r.key, person: r.person, bookedBy: D.me, series: seriesBy[r.seat] || null }; });
    var skipped = mp.rows.length - ok.length, seatsN = Object.keys(perSeat).length;
    var msg = (add.length === 1 ? '1 Buchung' : add.length + ' Buchungen') + ' auf ' + (seatsN === 1 ? '1 Platz' : seatsN + ' Plätzen') + ' angelegt.' +
      (skipped ? ' ' + skipped + (skipped === 1 ? ' Termin' : ' Termine') + ' übersprungen.' : '');
    state.bookings = state.bookings.concat(add);
    state.nextId = nid;
    state.multi = false;
    state.multiSel = [];
    flash(msg);
  }

  function book() {
    var seat = D.seatById[state.selected];
    if (!seat) return;
    var rows = planFor(seat), ok = rows.filter(function (r) { return r.ok; });
    if (!ok.length) return;
    var nid = state.nextId;
    var series = (state.mode === 'weekly' && ok.length > 1) ? 'S' + (nid++) : null;
    var add = ok.map(function (r) { return { id: 'n' + (nid++), seat: seat.id, date: r.key, person: state.bookFor, bookedBy: D.me, series: series }; });
    var skipped = rows.length - ok.length;
    var msg = (add.length === 1 ? '1 Buchung' : add.length + ' Buchungen') + ' für ' + state.bookFor + ' auf Platz ' + seat.id + ' angelegt.' +
      (skipped ? ' ' + skipped + (skipped === 1 ? ' Termin' : ' Termine') + ' übersprungen.' : '');
    state.bookings = state.bookings.concat(add);
    state.nextId = nid;
    flash(msg);
  }

  function cancel(id) {
    state.bookings = state.bookings.filter(function (b) { return b.id !== id; });
    flash('Buchung storniert.');
  }
  function cancelSeries(sid) {
    var n = 0;
    state.bookings = state.bookings.filter(function (b) { if (b.series === sid) { n++; return false; } return true; });
    flash(n + ' Buchungen der Serie storniert.');
  }

  // ---------- Abgeleitete Werte ----------
  function derive() {
    var ME = D.me;
    var cur = dateAt(state.dateIdx), curKey = key(cur), weekend = isWk(cur);
    var maxDate = dateAt(MAX);
    var occ = {};
    state.bookings.forEach(function (b) { if (b.date === curKey) occ[b.seat] = b; });
    var F = D.floors[state.floor];
    var booked = 0;
    Object.keys(occ).forEach(function (k) { var st = D.seatById[k]; if (st && !st.fixed && st.floor === F.id) booked++; });
    var pct = weekend ? 0 : Math.round(booked / F.bookable * 100);

    var selSeat = state.selected ? D.seatById[state.selected] : null;
    var sel = (state.panelOpen && selSeat && selSeat.floor === F.id) ? selSeat : null;
    var selB = sel ? occ[sel.id] : null;
    var pFixed = !!sel && sel.fixed;
    var pWeekend = !!sel && !pFixed && weekend;
    var pBooked = !!sel && !pFixed && !weekend && !!selB;
    var pFree = !!sel && !pFixed && !weekend && !selB;
    var canCancel = pBooked && (selB.person === ME || selB.bookedBy === ME);

    var mineList = state.bookings.filter(function (b) { return b.person === ME || b.bookedBy === ME; })
      .sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : a.seat.localeCompare(b.seat)); });

    return {
      ME: ME, cur: cur, curKey: curKey, weekend: weekend, maxDate: maxDate, occ: occ, F: F, pct: pct,
      sel: sel, selB: selB, pFixed: pFixed, pWeekend: pWeekend, pBooked: pBooked, pFree: pFree,
      canCancel: canCancel, isSeries: canCancel && !!selB.series, mineList: mineList
    };
  }

  // ---------- Rendering ----------
  function renderHeader(v) {
    return '' +
      '<header class="header">' +
        '<div class="brand">' +
          '<div class="logo"><div class="logo-bar" aria-hidden="true"></div>' +
            '<div class="logo-text"><span class="l1">finanz <b>informatik</b></span><span class="l2"><b>solutions</b> plus</span></div>' +
          '</div>' +
          '<span class="app-name">Platzreservierung</span>' +
        '</div>' +
        '<div class="user"><span class="avatar sm" aria-hidden="true">' + esc(initials(v.ME)) + '</span><span>' + esc(v.ME) + '</span></div>' +
      '</header>';
  }

  function navItem(id, label, badge) {
    var on = state.view === id;
    return '<button type="button" class="nav-item" data-action="view" data-arg="' + id + '" data-fk="nav-' + id + '"' + (on ? ' aria-current="page"' : '') + '>' +
      '<span>' + esc(label) + '</span>' +
      (badge ? '<span class="badge">' + badge + '</span>' : '') +
      '</button>';
  }

  function renderNav(v) {
    return '' +
      '<nav class="sidenav" aria-label="Hauptnavigation">' +
        '<div class="nav-group"><span class="nav-label">Buchungen</span>' +
          navItem('plan', 'Buchungsübersicht') + navItem('mine', 'Meine Buchungen', v.mineList.length) +
        '</div>' +
        '<div class="nav-group"><span class="nav-label">Suche</span>' +
          navItem('search', 'Mitarbeitende suchen') +
        '</div>' +
      '</nav>';
  }

  function renderDateBar(v) {
    var prevIdx = state.dateIdx - 1;
    while (prevIdx > 0 && isWk(dateAt(prevIdx))) prevIdx--;
    var nextIdx = state.dateIdx + 1;
    while (nextIdx < MAX && isWk(dateAt(nextIdx))) nextIdx++;
    var prevDisabled = prevIdx < 0, nextDisabled = nextIdx > MAX;

    var floorOpts = D.floorList.map(function (o) {
      return '<option value="' + esc(o.value) + '"' + (o.value === v.F.id ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    }).join('');

    var days = '';
    for (var i = 0; i <= MAX; i++) {
      var dt = dateAt(i), wk = isWk(dt), k = key(dt), sel = i === state.dateIdx;
      var mine = state.bookings.some(function (b) { return b.date === k && b.person === v.ME; });
      var aria = fmt(dt) + (mine ? ', eigene Buchung' : '') + (wk ? ', Wochenende' : '');
      days += '<button type="button" class="day' + (wk ? ' weekend' : '') + '" data-action="day" data-arg="' + i + '" data-fk="day-' + i + '"' +
        (wk ? ' disabled' : '') + ' aria-pressed="' + sel + '" aria-label="' + esc(aria) + '">' +
        '<span class="wd">' + wdName(dt) + '</span><span class="dd">' + p2(dt.getDate()) + '.' + p2(dt.getMonth() + 1) + '.</span>' +
        (mine ? '<span class="dot" aria-hidden="true"></span>' : '') +
        '</button>';
    }

    return '' +
      '<div class="datebar">' +
        '<div class="filters">' +
          '<label class="field">Standort<select class="select"><option value="fellbach">Fellbach</option></select></label>' +
          '<label class="field">Ebene<select class="select" id="floor">' + floorOpts + '</select></label>' +
          '<div class="field"><label for="datum">Datum</label>' +
            '<div class="date-nav">' +
              '<button type="button" class="icon-btn" aria-label="Vorheriger Tag" data-action="go-day" data-arg="' + prevIdx + '" data-fk="prev"' + (prevDisabled ? ' disabled' : '') + '>' + ICON.left + '</button>' +
              '<input id="datum" class="input" type="date" min="' + key(dateAt(0)) + '" max="' + key(v.maxDate) + '" value="' + v.curKey + '">' +
              '<button type="button" class="icon-btn" aria-label="Nächster Tag" data-action="go-day" data-arg="' + nextIdx + '" data-fk="next"' + (nextDisabled ? ' disabled' : '') + '>' + ICON.right + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="field">Zeitraum<span class="static-box">Ganztags</span></div>' +
          '<div class="load"><span class="field">Auslastung am ' + esc(fmtShort(v.cur)) + '</span>' +
            '<div class="load-row">' +
              '<div class="load-bar" role="img" aria-label="Auslastung ' + v.pct + ' Prozent"><div class="load-fill" style="width:' + v.pct + '%"></div></div>' +
              '<span class="load-val">' + v.pct + ' %</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="days-wrap">' +
          '<div class="days" id="days" role="group" aria-label="Buchbare Tage">' + days + '</div>' +
          '<span class="hint">Buchbar von heute bis ' + esc(fmt(v.maxDate)) + ' (' + MAX + ' Tage im Voraus). Vergangene Tage sind nicht einsehbar. Ein roter Punkt markiert Tage mit eigener Buchung.</span>' +
        '</div>' +
      '</div>';
  }

  function renderPlan(v) {
    var F = v.F, z = state.zoom;
    var rooms = F.rooms.map(function (r) {
      return '<div class="room" style="left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px;background:' + r.fill + '">' +
        '<span style="color:' + r.labelColor + ';font-weight:' + r.weight + '">' + esc(r.label) + '</span></div>';
    }).join('');

    var seats = F.seats.map(function (seat) {
      var inMulti = state.multi && state.multiSel.some(function (e) { return e.seat === seat.id; });
      var b = v.occ[seat.id], isSel = (!state.multi && !!v.sel && seat.id === v.sel.id) || inMulti;
      var bg = '#ffffff', fg = '#000046', bd = '#000046', text = String(seat.num), fs = 12, st = 'frei';
      if (seat.fixed) { bg = '#d4d6d7'; bd = '#8a8d91'; fg = '#55595d'; text = '–'; st = 'fest vergeben'; }
      else if (v.weekend) { bg = '#f4f4f8'; bd = '#d4d6d7'; fg = '#6b6e72'; st = 'Wochenende'; }
      else if (b && b.person === v.ME) { bg = '#e22126'; bd = '#e22126'; fg = '#ffffff'; text = initials(v.ME); fs = 10; st = 'von dir gebucht'; }
      else if (b) { bg = '#000046'; bd = '#000046'; fg = '#ffffff'; text = initials(b.person); fs = 10; st = 'belegt von ' + b.person; }
      var aria = 'Platz ' + seat.id + ', ' + st;
      return '<button type="button" class="seat" data-action="seat" data-arg="' + esc(seat.id) + '" data-fk="seat-' + esc(seat.id) + '" aria-label="' + esc(aria) + '" title="' + esc(aria) + '" ' +
        'style="left:' + seat.x + 'px;top:' + seat.y + 'px;border-color:' + bd + ';background:' + bg + ';color:' + fg + ';font-size:' + fs + 'px;' +
        'box-shadow:' + (isSel ? '0 0 0 3px #ffffff, 0 0 0 6px #e22126' : 'none') + ';z-index:' + (isSel ? 3 : 1) + '">' + esc(text) + '</button>';
    }).join('');

    var legend = F.legend.map(function (l) {
      return '<span><span class="legend-sw" aria-hidden="true" style="background:' + l.fill + '"></span>' + esc(l.label) + '</span>';
    }).join('');

    var lb = F.legendBox;
    var court = F.court ? '<div class="court" style="left:' + F.court.x + 'px;top:' + F.court.y + 'px;width:' + F.court.w + 'px;height:' + F.court.h + 'px">Innenhof</div>' : '';

    return '' +
      '<div class="plan-layout">' +
        '<section class="plan" aria-label="Grundriss ' + esc(F.label) + '">' +
          '<div class="plan-tools">' +
            '<div class="key">' +
              '<span><span class="sw free" aria-hidden="true"></span>frei</span>' +
              '<span><span class="sw taken" aria-hidden="true"></span>belegt</span>' +
              '<span><span class="sw mine" aria-hidden="true"></span>meine Buchung</span>' +
              '<span><span class="sw fixed" aria-hidden="true"></span>fest vergeben</span>' +
              '<span><span class="sw picked" aria-hidden="true"></span>ausgewählt</span>' +
            '</div>' +
            '<div class="plan-actions">' +
            '<button type="button" class="btn multi-btn" data-action="multi-toggle" data-fk="multi-toggle" aria-pressed="' + state.multi + '">' + ICON.multi +
              '<span>' + (state.multi ? 'Mehrfachauswahl beenden' : 'Mehrere Plätze buchen') + '</span></button>' +
            '<div class="zoom">' +
              '<button type="button" class="icon-btn" aria-label="Verkleinern" data-action="zoom" data-arg="-1" data-fk="zoom-out">' + ICON.minus + '</button>' +
              '<span class="zoom-val">' + Math.round(z * 100) + ' %</span>' +
              '<button type="button" class="icon-btn" aria-label="Vergrößern" data-action="zoom" data-arg="1" data-fk="zoom-in">' + ICON.plus + '</button>' +
            '</div>' +
            '</div>' +
          '</div>' +
          (v.weekend ? '<div class="note" role="note">' + esc(fmt(v.cur)) + ': Am Wochenende sind keine Buchungen möglich.</div>' : '') +
          '<div class="plan-scroll" id="plan-scroll">' +
            '<div class="plan-canvas" style="width:' + Math.round(F.W * z) + 'px;height:' + Math.round(F.H * z) + 'px">' +
              '<div class="plan-inner" style="width:' + F.W + 'px;height:' + F.H + 'px;transform:scale(' + z + ')">' +
                court +
                '<div class="legend" style="left:' + lb.x + 'px;top:' + lb.y + 'px;width:' + lb.w + 'px">' +
                  '<span class="legend-title">Legende</span>' +
                  '<div class="legend-grid" style="grid-template-columns:repeat(' + lb.cols + ', minmax(0, 1fr))">' + legend + '</div>' +
                '</div>' +
                rooms + seats +
              '</div>' +
            '</div>' +
          '</div>' +
          '<span class="hint">' + (state.multi
            ? 'Mehrfachauswahl aktiv: freie Plätze anklicken, um sie hinzuzufügen oder zu entfernen.'
            : 'Platz anklicken, um ihn zu buchen oder die Belegung zu sehen.') + ' Die Belegung ist Beispieldatenbestand.</span>' +
        '</section>' +
        (state.multi ? renderMultiPanel(v) : (v.sel ? renderPanel(v) : '')) +
      '</div>';
  }

  function renderPanel(v) {
    var sel = v.sel, selB = v.selB, curLabel = fmt(v.cur);
    var props = sel.props.map(function (p) { return '<span class="chip">' + esc(p) + '</span>'; }).join('');
    var html = '' +
      '<aside class="panel" aria-label="Buchung">' +
        '<div class="panel-head">' +
          '<div class="stack"><span class="hint">Arbeitsplatz</span><h2>' + esc(sel.id) + '</h2></div>' +
          '<button type="button" class="icon-btn plain" aria-label="Schließen" data-action="close" data-fk="close">' + ICON.close + '</button>' +
        '</div>' +
        '<dl class="facts">' +
          '<div><dt>Raum</dt><dd>' + esc(sel.room) + '</dd></div>' +
          '<div><dt>Team</dt><dd>' + esc(sel.team || '–') + '</dd></div>' +
          '<div><dt>Ebene</dt><dd>' + esc(v.F.label) + '</dd></div>' +
          '<div><dt>Standort</dt><dd>Fellbach</dd></div>' +
        '</dl>' +
        '<div class="stack g8"><span class="hint">Eigenschaften</span><div class="chips">' + props + '</div></div>' +
        '<div class="panel-date">' + esc(curLabel) + '</div>';

    if (v.pFixed) html += '<p class="text">Dieser Platz ist fest vergeben und kann nicht gebucht werden.</p>';
    if (v.pWeekend) html += '<p class="text">Am Wochenende sind keine Buchungen möglich. Wähle einen Werktag.</p>';

    if (v.pBooked) {
      var t = D.teamOf[selB.person];
      var info = (t ? 'Team ' + t + ' · ' : '') + 'Ganztags' + (selB.series ? ' · wöchentliche Serie' : '') +
        (selB.bookedBy && selB.bookedBy !== selB.person ? ' · gebucht von ' + selB.bookedBy : '');
      html += '<div class="stack g16">' +
        '<div class="booked-card">' +
          '<span class="avatar md" aria-hidden="true" style="background:' + (selB.person === v.ME ? '#e22126' : '#000046') + '">' + esc(initials(selB.person)) + '</span>' +
          '<div class="stack"><span class="who">Gebucht für ' + esc(selB.person) + '</span><span class="hint">' + esc(info) + '</span></div>' +
        '</div>' +
        (v.canCancel ? '<div class="btn-row">' +
          '<button type="button" class="btn" data-action="cancel-sel" data-fk="cancel-sel">Diesen Tag stornieren</button>' +
          (v.isSeries ? '<button type="button" class="btn danger" data-action="cancel-series" data-fk="cancel-series">Ganze Serie stornieren</button>' : '') +
        '</div>' : '') +
      '</div>';
    }

    if (v.pFree) {
      var isSingle = state.mode === 'single';
      var rows = planFor(sel);
      var okCount = rows.filter(function (r) { return r.ok; }).length;

      var rowsHtml = checkRows(rows);
      if (!rows.length) rowsHtml = '<span class="check-empty">Bitte mindestens einen Wochentag wählen.</span>';

      html += '<div class="stack g20">' +
        '<div class="seg three" role="group" aria-label="Buchungsart">' +
          '<button type="button" data-action="mode" data-arg="single" data-fk="mode-single" aria-pressed="' + isSingle + '">Einfache Buchung</button>' +
          '<button type="button" data-action="mode" data-arg="weekly" data-fk="mode-weekly" aria-pressed="' + !isSingle + '">Wöchentlich</button>' +
          '<button type="button" data-action="to-multi" data-fk="to-multi" aria-pressed="false">Mehrere Plätze</button>' +
        '</div>' +
        (isSingle
          ? '<div class="single-box">' + ICON.cal + '<div class="stack" style="gap:0"><span style="font-size:16px;font-weight:700">Ganztags</span><span class="hint">' + esc(curLabel) + '</span></div></div>'
          : weeklyFields('wt')) +
        '<label class="field lg">Buchung für<select class="select" id="bookfor">' + personOptions(state.bookFor, false) + '</select></label>' +
        '<div class="stack g8">' +
          '<span class="hint">' + esc(isSingle ? 'Prüfung' : 'Termine der Serie: ' + okCount + ' von ' + rows.length + ' buchbar') + '</span>' +
          '<div class="check-list">' + rowsHtml + '</div>' +
        '</div>' +
        '<p class="text small">Buchungen sind höchstens ' + MAX + ' Tage im Voraus möglich, also bis ' + esc(fmt(v.maxDate)) + '.</p>' +
        '<div class="btn-row">' +
          '<button type="button" class="btn primary wide" data-action="book" data-fk="book"' + (okCount === 0 ? ' disabled' : '') + '>' + (okCount > 1 ? okCount + ' Termine buchen' : 'Buchen') + '</button>' +
          '<button type="button" class="btn wide" data-action="close" data-fk="abort">Abbrechen</button>' +
        '</div>' +
      '</div>';
    }

    return html + '</aside>';
  }

  // Gemeinsame Bausteine für Einzel- und Mehrfachbuchung
  function personOptions(selected, withEmpty) {
    var opts = [{ value: D.me, label: D.me + ' (ich)' }].concat(
      D.people.slice().sort(function (a, b) { return a.name.localeCompare(b.name); })
        .map(function (p) { return { value: p.name, label: p.name + ' · ' + p.team }; })
    );
    if (withEmpty) opts.unshift({ value: '', label: 'Person wählen' });
    return opts.map(function (o) {
      return '<option value="' + esc(o.value) + '"' + (o.value === selected ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    }).join('');
  }

  function weeklyFields(labelId) {
    var wds = [1, 2, 3, 4, 5].map(function (g) {
      return '<button type="button" data-action="wd" data-arg="' + g + '" data-fk="wd-' + g + '" aria-pressed="' + !!state.weekdays[g] + '">' + ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'][g] + '</button>';
    }).join('');
    var untilOpts = [];
    for (var u = state.dateIdx; u <= MAX; u++) {
      var ud = dateAt(u);
      if (!isWk(ud)) untilOpts.push({ value: String(u), label: fmt(ud) });
    }
    var untilVal = untilOpts.length ? untilOpts[untilOpts.length - 1].value : '';
    untilOpts.forEach(function (o) { if (+o.value <= state.untilIdx) untilVal = o.value; });
    var untilHtml = untilOpts.map(function (o) {
      return '<option value="' + o.value + '"' + (o.value === untilVal ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    }).join('');
    return '<div class="stack g16">' +
      '<div class="stack g8"><span id="' + labelId + '" class="hint">Wochentage</span><div class="wds" role="group" aria-labelledby="' + labelId + '">' + wds + '</div></div>' +
      '<label class="field lg">Wiederholen bis<select class="select" id="until">' + untilHtml + '</select></label>' +
    '</div>';
  }

  function checkRows(rows) {
    return rows.map(function (r) {
      return '<div class="check-row"><span>' + esc(r.label) + '</span><span class="st" style="color:' + r.color + '">' + esc(r.status) + '</span></div>';
    }).join('');
  }

  function renderMultiPanel(v) {
    var n = state.multiSel.length, isSingle = state.mode === 'single';
    var title = n === 0 ? 'Plätze wählen' : (n === 1 ? '1 Platz gewählt' : n + ' Plätze gewählt');
    var html = '' +
      '<aside class="panel" aria-label="Mehrfachbuchung">' +
        '<div class="panel-head">' +
          '<div class="stack"><span class="hint">Mehrfachbuchung</span><h2>' + esc(title) + '</h2></div>' +
          '<button type="button" class="icon-btn plain" aria-label="Mehrfachbuchung beenden" data-action="multi-toggle" data-fk="multi-close">' + ICON.close + '</button>' +
        '</div>' +
        '<div class="panel-date">' + esc(fmt(v.cur)) + '</div>';

    if (!n) {
      html += '<p class="text">Klicke im Plan auf freie Plätze, um sie auszuwählen. Ein zweiter Klick nimmt einen Platz wieder heraus. Jeder Platz bekommt eine Person, z. B. für ein Teamtreffen.</p>';
      return html + '</aside>';
    }

    var mp = multiPlan();
    var okN = mp.rows.filter(function (r) { return r.ok; }).length;
    var msg = v.weekend ? 'Am Wochenende sind keine Buchungen möglich.'
      : (mp.missing ? 'Bitte für jeden Platz eine Person wählen.'
      : (!mp.rows.length ? 'Bitte mindestens einen Wochentag wählen.' : ''));
    var cannot = !!msg || okN === 0;

    var entries = state.multiSel.map(function (e) {
      var st = D.seatById[e.seat];
      var team = st && st.team ? 'Team ' + st.team : 'Raum ' + (st ? st.room : '');
      return '<div class="multi-entry">' +
        '<label class="field lg multi-field"><span><b style="color:#000046">Platz ' + esc(e.seat) + '</b> · ' + esc(team) + '</span>' +
          '<select class="select" id="mp-' + esc(e.seat) + '" data-seat="' + esc(e.seat) + '">' + personOptions(e.person, true) + '</select>' +
        '</label>' +
        '<button type="button" class="icon-btn" aria-label="Platz ' + esc(e.seat) + ' entfernen" data-action="multi-remove" data-arg="' + esc(e.seat) + '">' + ICON.closeSm + '</button>' +
      '</div>';
    }).join('');

    html += '<div class="stack g20">' +
      '<div class="stack" style="gap:0">' + entries + '</div>' +
      '<div class="seg" role="group" aria-label="Buchungsart">' +
        '<button type="button" data-action="mode" data-arg="single" data-fk="mmode-single" aria-pressed="' + isSingle + '">Nur dieser Tag</button>' +
        '<button type="button" data-action="mode" data-arg="weekly" data-fk="mmode-weekly" aria-pressed="' + !isSingle + '">Wöchentlich</button>' +
      '</div>' +
      (isSingle ? '' : weeklyFields('wt2')) +
      '<div class="stack g8">' +
        '<span class="hint">' + okN + ' von ' + mp.rows.length + ' Buchungen möglich</span>' +
        '<div class="check-list tall">' + checkRows(mp.rows) + '</div>' +
      '</div>' +
      (msg ? '<p class="text small alert" role="alert">' + esc(msg) + '</p>' : '') +
      '<p class="text small">Buchungen sind höchstens ' + MAX + ' Tage im Voraus möglich, also bis ' + esc(fmt(v.maxDate)) + '. Belegte Termine werden übersprungen.</p>' +
      '<div class="btn-row">' +
        '<button type="button" class="btn primary wide" data-action="multi-book" data-fk="multi-book"' + (cannot ? ' disabled' : '') + '>' + (okN > 1 ? okN + ' Buchungen anlegen' : 'Buchen') + '</button>' +
        '<button type="button" class="btn wide" data-action="multi-clear" data-fk="multi-clear">Auswahl leeren</button>' +
      '</div>' +
    '</div>';

    return html + '</aside>';
  }

  function renderMine(v) {
    var rows = v.mineList.map(function (b) {
      var idx = idxOf(b.date);
      return '<div class="tr">' +
        '<span>' + esc(fmt(dateAt(idx))) + '</span>' +
        '<span>' + esc(b.seat + ' · ' + D.seatById[b.seat].floorLabel) + '</span>' +
        '<span>' + esc(b.person === v.ME ? 'mich' : b.person) + '</span>' +
        '<span class="kind">' + (b.series ? 'Wöchentlich · Ganztags' : 'Einzeln · Ganztags') + '</span>' +
        '<span class="actions">' +
          '<button type="button" class="btn sm" data-action="open" data-arg="' + esc(b.seat) + '" data-idx="' + idx + '">Auf Plan</button>' +
          '<button type="button" class="btn sm danger" data-action="cancel" data-arg="' + esc(b.id) + '">Stornieren</button>' +
        '</span>' +
      '</div>';
    }).join('');

    return '' +
      '<section class="stack g16" aria-label="Meine Buchungen">' +
        '<p class="text" style="color:#55595d">Deine Buchungen und Buchungen, die du für andere angelegt hast, von heute bis ' + esc(fmt(v.maxDate)) + '.</p>' +
        (v.mineList.length ? '' :
          '<div class="empty"><span style="font-size:16px">Keine Buchungen im buchbaren Zeitraum.</span>' +
          '<button type="button" class="btn primary" data-action="view" data-arg="plan" data-fk="go-plan">Platz buchen</button></div>') +
        '<div class="table-scroll"><div class="table">' +
          '<div class="tr th"><span>Datum</span><span>Platz</span><span>Für</span><span>Art</span><span>Aktionen</span></div>' +
          rows +
        '</div></div>' +
      '</section>';
  }

  function renderSearch(v) {
    var q = state.query.trim().toLowerCase();
    var body = '';
    if (q) {
      var all = [{ name: v.ME, team: '' }].concat(D.people);
      var results = all.filter(function (p) {
        return p.name.toLowerCase().indexOf(q) >= 0 || (p.team && p.team.toLowerCase().indexOf(q) >= 0);
      }).sort(function (a, b) { return a.name.localeCompare(b.name); });

      var cards = results.map(function (p) {
        var rows = state.bookings.filter(function (b) { return b.person === p.name; })
          .sort(function (a, b) { return a.date < b.date ? -1 : 1; })
          .map(function (b) {
            var idx = idxOf(b.date);
            return '<div class="card-row"><span><b>' + esc(fmtShort(dateAt(idx))) + '</b> · Platz ' + esc(b.seat + ' · ' + D.seatById[b.seat].floorLabel) + '</span>' +
              '<button type="button" class="btn sm" data-action="open" data-arg="' + esc(b.seat) + '" data-idx="' + idx + '">Auf Plan</button></div>';
          });
        return '<div class="card">' +
          '<div class="person"><span class="avatar md" aria-hidden="true">' + esc(initials(p.name)) + '</span>' +
            '<div class="stack" style="gap:0"><span class="name">' + esc(p.name) + '</span><span class="hint">' + esc(p.team ? 'Team ' + p.team : 'Mitarbeitende') + '</span></div></div>' +
          (rows.length ? '' : '<span class="hint">Keine Buchung bis ' + esc(fmt(v.maxDate)) + '.</span>') +
          '<div class="stack" style="gap:0">' + rows.join('') + '</div>' +
        '</div>';
      }).join('');

      body = '<div class="stack g16"><span class="hint">' + (results.length === 1 ? '1 Treffer' : results.length + ' Treffer') + '</span>' +
        '<div class="cards">' + cards + '</div></div>';
    } else {
      var present = state.bookings.filter(function (b) { return b.date === v.curKey; })
        .sort(function (a, b) { return a.person.localeCompare(b.person); })
        .map(function (b) {
          var t2 = D.teamOf[b.person];
          return '<div class="present-item"><div class="stack" style="gap:0">' +
            '<span style="font-size:16px;font-weight:700">' + esc(b.person) + '</span>' +
            '<span class="hint">' + esc((t2 ? 'Team ' + t2 : 'Mitarbeitende') + ' · Platz ' + b.seat + ' · ' + D.seatById[b.seat].floorLabel) + '</span></div>' +
            '<button type="button" class="btn sm" data-action="open" data-arg="' + esc(b.seat) + '" data-idx="' + state.dateIdx + '">Auf Plan</button></div>';
        });
      body = '<div class="stack" style="gap:12px">' +
        '<h2>Vor Ort am ' + esc(fmt(v.cur)) + '</h2>' +
        '<span class="hint">' + (v.weekend ? 'Am Wochenende gibt es keine Buchungen.' : present.length + ' Mitarbeitende haben an diesem Tag einen Platz gebucht.') + '</span>' +
        '<div class="present">' + present.join('') + '</div>' +
      '</div>';
    }

    return '' +
      '<section class="stack" style="gap:24px" aria-label="Mitarbeitende suchen">' +
        '<div class="search-box">' +
          '<label for="suche" class="hint">Name oder Team</label>' +
          '<div class="search-field">' + ICON.search +
            '<input id="suche" class="input" type="search" value="' + esc(state.query) + '" placeholder="z. B. Keller oder 1130" autocomplete="off">' +
          '</div>' +
          '<span class="hint">Zeigt, wann und wo Mitarbeitende von heute bis ' + esc(fmt(v.maxDate)) + ' vor Ort sind.</span>' +
        '</div>' +
        body +
      '</section>';
  }

  var TITLES = { plan: 'Buchungsübersicht', mine: 'Meine Buchungen', search: 'Mitarbeitende suchen' };
  var root = document.getElementById('app');

  function render() {
    // Fokus und Scrollpositionen über das Neuzeichnen hinweg erhalten
    var ae = document.activeElement, focusId = null, focusKey = null, selStart = null, selEnd = null;
    if (ae && root.contains(ae)) {
      if (ae.id) focusId = ae.id;
      else if (ae.getAttribute('data-fk')) focusKey = ae.getAttribute('data-fk');
      if (ae.tagName === 'INPUT' && ae.type === 'search') { selStart = ae.selectionStart; selEnd = ae.selectionEnd; }
    }
    var scrolls = {};
    ['plan-scroll', 'days'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) scrolls[id] = [el.scrollLeft, el.scrollTop];
    });

    var v = derive();
    document.title = 'Platzreservierung – ' + TITLES[state.view];
    root.innerHTML = '' +
      renderHeader(v) +
      '<div class="layout">' +
        renderNav(v) +
        '<main class="main">' +
          '<div class="page-head"><span class="eyebrow">Platzreservierung</span><h1>' + esc(TITLES[state.view]) + '</h1></div>' +
          (state.view !== 'mine' ? renderDateBar(v) : '') +
          (state.toast ? '<div class="toast" role="status">' + ICON.check + '<span>' + esc(state.toast) + '</span></div>' : '') +
          (state.view === 'plan' ? renderPlan(v) : '') +
          (state.view === 'mine' ? renderMine(v) : '') +
          (state.view === 'search' ? renderSearch(v) : '') +
        '</main>' +
      '</div>';

    Object.keys(scrolls).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.scrollLeft = scrolls[id][0]; el.scrollTop = scrolls[id][1]; }
    });
    var target = focusId ? document.getElementById(focusId) : (focusKey ? root.querySelector('[data-fk="' + focusKey + '"]') : null);
    if (target && !target.disabled) {
      target.focus({ preventScroll: true });
      if (selStart != null && target.setSelectionRange) target.setSelectionRange(selStart, selEnd);
    }
  }

  // ---------- Ereignisse ----------
  root.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el || el.disabled || !root.contains(el)) return;
    var a = el.getAttribute('data-action'), arg = el.getAttribute('data-arg');
    switch (a) {
      case 'view': setState({ view: arg }); break;
      case 'day': setState({ dateIdx: +arg }); break;
      case 'go-day': setState({ dateIdx: +arg }); break;
      case 'zoom':
        var z = Math.round((state.zoom + 0.1 * (+arg)) * 10) / 10;
        setState({ zoom: Math.min(1.4, Math.max(0.5, z)) });
        break;
      case 'seat': if (state.multi) toggleMulti(arg); else openSeat(arg); break;
      case 'multi-toggle': toggleMultiMode(); break;
      case 'to-multi':
        setState({ multi: true, multiSel: state.selected ? [{ seat: state.selected, person: state.bookFor }] : [], panelOpen: false, selected: null });
        break;
      case 'multi-remove': setState({ multiSel: state.multiSel.filter(function (x) { return x.seat !== arg; }) }); break;
      case 'multi-clear': setState({ multiSel: [] }); break;
      case 'multi-book': multiBook(); break;
      case 'open': openSeat(arg, +el.getAttribute('data-idx')); break;
      case 'close': setState({ panelOpen: false }); break;
      case 'mode': setState({ mode: arg }); break;
      case 'wd':
        var w = Object.assign({}, state.weekdays); w[arg] = !w[arg];
        setState({ weekdays: w });
        break;
      case 'book': book(); break;
      case 'cancel': cancel(arg); break;
      case 'cancel-sel': if (state.selected) { var b1 = derive().selB; if (b1) cancel(b1.id); } break;
      case 'cancel-series': var b2 = derive().selB; if (b2 && b2.series) cancelSeries(b2.series); break;
    }
  });

  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute('data-seat')) {
      var seatId = t.getAttribute('data-seat'), person = t.value;
      setState({ multiSel: state.multiSel.map(function (x) { return x.seat === seatId ? { seat: x.seat, person: person } : x; }) });
    }
    else if (t.id === 'floor') setState({ floor: t.value, panelOpen: false, selected: null, multiSel: [] });
    else if (t.id === 'until') setState({ untilIdx: parseInt(t.value, 10) });
    else if (t.id === 'bookfor') setState({ bookFor: t.value });
    else if (t.id === 'datum') {
      if (!t.value) return;
      var idx = idxOf(t.value);
      if (idx < 0 || idx > MAX) { flash('Nur Tage von heute bis ' + fmt(dateAt(MAX)) + ' sind wählbar.'); return; }
      setState({ dateIdx: idx });
    }
  });

  root.addEventListener('input', function (e) {
    if (e.target.id === 'suche') setState({ query: e.target.value });
  });

  render();
})();
