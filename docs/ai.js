// Hallenkick – KI der Mitspieler, Torwart, Spielfluss und Hauptschleife
function scoreGoal(team) {
  if (!state.running) return;
  state.score[team]++;
  $('s' + team).textContent = state.score[team];
  const ev = goalEvent(team);
  state.goals.push(ev);
  popup('TOR!', teamColor(team), true);
  if (ev.s) popup(ev.og ? `Eigentor ${ev.s}` : ev.a ? `${ev.s} · Vorlage ${ev.a}` : ev.s, '#FFFFFF');
  sfx('goal');
  burst(state.ball.x, state.ball.y, teamColor(team), 40);
  state.shake = 0.35;
  state.cheer = 2.6; state.cheerTeam = team; // Fans dieses Teams springen auf
  state.running = false;
  const id = state.matchId;
  setTimeout(() => {
    if (id !== state.matchId || state.matchOver) return; // inzwischen neues Spiel oder Ende
    state.running = true; resetPositions(1 - team);
  }, 1500);
}

// Werte der eigenen Mannschaft ohne eigene Stufe (wie bisher)
const LEGACY = { speed: 1, think: [0.7, 1.3], shoot: 0.6, aim: 60, err: 0, gk: 230 };

// Spielerprofil: CPU-Mannschaft nach Schwierigkeit im Hauptmenü.
// Eigene KI-Mitspieler laufen und halten (Torwart) wie bisher mit den Grundwerten, schließen aber
// mindestens so gut ab wie die CPU der gewählten Stufe – sonst würden ihre Schüsse gegen die
// stärkeren Torhüter höherer Stufen immer schlechter.
const ownProfiles = {};
function profile(p) {
  if (p.team === 1) return DIFFS[DIFF];
  if (!ownProfiles[DIFF]) {
    const d = DIFFS[DIFF];
    ownProfiles[DIFF] = {
      ...LEGACY,
      shoot: Math.max(LEGACY.shoot, d.shoot),
      aim: Math.min(LEGACY.aim, d.aim),
    };
  }
  return ownProfiles[DIFF];
}

// Abschluss der eigenen KI-Mitspieler: zielt ins Eck, das weiter vom Torwart entfernt ist (steht er mittig, an den langen
// Pfosten). Streuung und Schusshärte hängen vom Können ab (aim: kleine Zahl = präzise).
function aiShoot(p) {
  const gx = attackX(p.team);
  const keeper = state.players.find((q) => q.team !== p.team && q.gk);
  const pr = profile(p);
  const off = keeper ? keeper.y - H / 2 : 0;
  const top = Math.abs(off) > 6 ? off > 0 : p.y > H / 2;
  const ty = (top ? GOAL_TOP + 15 : GOAL_BOT - 15) + (Math.random() - 0.5) * pr.aim;
  const ang = Math.atan2(ty - p.y, gx - p.x);
  const q = 1 - Math.min(1, pr.aim / 140);          // 0 = ungenau … 1 = präzise
  kick(p, Math.cos(ang), Math.sin(ang), 620 + q * 280 + Math.random() * 200);
  popup('SCHUSS', teamColor(p.team));
}
function spd(p) { return profile(p).speed * staminaFactor(p); } // müde Spieler sind langsamer
function gkSpeed(p) { return profile(p).gk; }
function errChance(p) { return profile(p).err; }
function aimNoise(p) { return profile(p).aim; }
function shootChance(p) { return profile(p).shoot; }
function think(p) {
  const [a, b] = profile(p).think;
  return a + Math.random() * (b - a);
}

function aiPlayer(p, dt) {
  const b = state.ball;
  const hasBall = b.owner >= 0;
  const ownerIsMe = hasBall && state.players[b.owner].team === p.team;
  const enemyHasBall = hasBall && !ownerIsMe;
  p.aiT -= dt;

  if (p.gk) {
    // Torwart: bleibt im eigenen Tor, fährt zum Ball
    const gx = ownGoalX(p.team) + (ownGoalX(p.team) < W / 2 ? 14 : -14);
    const ty = Math.min(GOAL_BOT - 10, Math.max(GOAL_TOP + 10, b.y));
    moveTowards(p, gx, ty, gkSpeed(p), dt);
    if (hasBall && state.players[b.owner] === p) {
      p.face = awayDir(p) > 0 ? 0 : Math.PI; // Ball vor dem Torwart, nicht im eigenen Tor
      passOrClear(p);
    } else if (!hasBall && !ballOverLine() && dist(p.x, p.y, b.x, b.y) < 29 && b.z < 6 && p.cool <= 0) { // Reichweite des Torwarts; hinter der Linie ist es schon ein Tor
      if (!keeperSaves(p)) return;
      b.owner = state.players.indexOf(p); b.vx = 0; b.vy = 0;
      touch(p);
    }
    return;
  }

  // Spieler mit Ball: schießen, abspielen oder vorwärts ziehen
  if (hasBall && state.players[b.owner] === p) {
    if (p.aiT <= 0) {
      p.aiT = think(p);
      const gx = attackX(p.team);
      if (Math.abs(gx - p.x) < 260 && Math.random() < shootChance(p)) {
        if (p.team === 0) aiShoot(p); // eigene Mitspieler: gezielter Abschluss ins freie Eck
        else {
          // CPU: bisheriger Abschluss (Schwierigkeitsstufen sind darauf abgestimmt)
          const ang = Math.atan2(H / 2 - p.y + (Math.random() - 0.5) * aimNoise(p), gx - p.x);
          kick(p, Math.cos(ang), Math.sin(ang), 560 + Math.random() * 300);
          popup('SCHUSS', teamColor(p.team));
        }
        return;
      }
      // Anspiel auf den besten freien Mitspieler statt zufällig
      const target = bestPassTarget(p);
      if (target && Math.random() < 0.75) {
        kick(p, target.x - p.x, target.y - p.y, 430);
        return;
      }
    }
    // Fehler am Ball: der CPU-Spieler verliert ihn gelegentlich
    if (Math.random() < errChance(p) * dt) { kick(p, Math.random() - 0.5, Math.random() - 0.5, 180); return; }
    moveTowards(p, attackX(p.team), H / 2 + Math.sin(performance.now() / 700 + p.idx) * 120, MOVE_SPEED * 0.9 * spd(p), dt);
    return;
  }

  // Ballnahe Feldspieler verfolgen den losen Ball
  const closest = nearestFieldIdx(p.team, b.x, b.y);
  if (!hasBall && p.idx === closest) {
    moveTowards(p, b.x, b.y, MOVE_SPEED * 1.05 * spd(p), dt);
    return;
  }
  // Sonst Positionsspiel: Angriff abseits des Balls, Pressing oder Raumdeckung
  const t = fieldTarget(p);
  const pressing = enemyHasBall && fieldRank(p, b.x, b.y) < 2;
  moveTowards(p, clampX(t.x), clampY(t.y), MOVE_SPEED * (pressing ? 1.05 : 0.9) * spd(p), dt);
  if (pressing) {
    const o = state.players[b.owner];
    if (dist(p.x, p.y, o.x, o.y) < 34 && p.cool <= 0 && Math.random() < (profile(p).slide || 0.01)) {
      p.slide = 0.3; p.slideDir = [Math.cos(p.face), Math.sin(p.face)];
    }
  }
}

function clampX(x) { return Math.min(FR - 30, Math.max(FL + 30, x)); }
function clampY(y) { return Math.min(FB - 25, Math.max(FT + 25, y)); }

// Rang eines Feldspielers nach Abstand zu einem Punkt (0 = am nächsten)
function fieldRank(p, x, y) {
  const list = state.players
    .filter((q) => q.team === p.team && !q.gk)
    .sort((a, c) => dist(a.x, a.y, x, y) - dist(c.x, c.y, x, y));
  return list.indexOf(p);
}

// Zielpunkt eines Feldspielers ohne Ball
function fieldTarget(p) {
  const b = state.ball;
  const owner = b.owner >= 0 ? state.players[b.owner] : null;
  const dir = attackX(p.team) > W / 2 ? 1 : -1;
  const lanes = [0.15, 0.85, 0.35, 0.65];
  const lane = lanes[(p.idx - 1 + 4) % 4];
  const wob = Math.sin(performance.now() / 900 + p.idx * 1.7) * 35;
  const laneY = FT + (FB - FT) * lane + wob;

  if (owner && owner.team === p.team) {
    // Eigener Ballbesitz: anbieten und in freie Räume laufen
    return { x: owner.x + dir * (110 + p.idx * 20), y: laneY };
  }
  if (owner) {
    // Gegner hat den Ball: die zwei nächsten pressen, die anderen decken den Raum zum eigenen Tor
    if (fieldRank(p, owner.x, owner.y) < 2) return { x: owner.x, y: owner.y };
    return { x: b.x + (ownGoalX(p.team) - b.x) * 0.4, y: (b.y + homePos(p.team, p.idx).y) / 2 };
  }
  // Loser Ball: zweiter Spieler bietet sich zum Anspiel an, die anderen gehen in die Tiefe
  if (fieldRank(p, b.x, b.y) === 1) return { x: b.x - dir * 90, y: b.y + (p.idx % 2 ? 70 : -70) };
  return { x: b.x + dir * 120, y: laneY };
}

// Bester freier Mitspieler als Anspielpunkt (Vorwärtsdrang, Freiraum, Entfernung)
function bestPassTarget(p) {
  const dir = attackX(p.team) > W / 2 ? 1 : -1;
  let best = null, bs = -Infinity;
  state.players.forEach((q) => {
    if (q.team !== p.team || q === p || q.gk) return;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < 60 || d > 380) return;
    let open = 999;
    state.players.forEach((o) => { if (o.team !== p.team) open = Math.min(open, dist(o.x, o.y, q.x, q.y)); });
    const sc = (q.x - p.x) * dir / 100 + Math.min(open, 120) / 40 - d / 200;
    if (sc > bs) { bs = sc; best = q; }
  });
  if (!best || bs < -0.5) return null;
  return { x: best.x + best.vx * 0.3, y: best.y + best.vy * 0.3 };
}

function nearestFieldIdx(team, x, y) {
  let best = -1, bd = Infinity;
  state.players.forEach((p, i) => {
    if (p.team !== team || p.gk) return;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = i; }
  });
  return state.players[best] ? state.players[best].idx : -1;
}

// Richtung weg vom eigenen Tor: +1 = nach rechts, -1 = nach links
function awayDir(p) {
  return ownGoalX(p.team) < W / 2 ? 1 : -1;
}

// Torwart spielt ab: zu einem freien Mitspieler vor ihm, sonst weit nach vorn – nie zum eigenen Tor
function passOrClear(p) {
  if (p.aiT > 0) return;
  p.aiT = 0.8;
  const away = awayDir(p);
  const target = bestPassTarget(p);
  if (target && (target.x - p.x) * away > 40 && Math.random() < 0.6) kick(p, target.x - p.x, target.y - p.y, 430);
  else kick(p, away, (Math.random() - 0.5) * 1.2, 420);
}

// Hält der Torwart einen Ball in Reichweite? Langsame Bälle immer, harte Schüsse je nach
// Tempo und Torwartstärke. Jeder Schuss bekommt nur einen Versuch. Bei einem harten Schuss
// kann er auch abwehren (ohne Ballkontakt fürs Protokoll: ein Abpraller ins Tor zählt für den Schützen).
function keeperSaves(p) {
  const b = state.ball;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp <= 450) return true;
  if (b.saveTry === p.team) return false;
  b.saveTry = p.team;
  const base = 0.68 + (gkSpeed(p) - 170) / 110 * 0.26;          // 0,68 (schwach) bis 0,94 (stark)
  const chance = Math.min(0.93, Math.max(0.33, base - (sp - 450) / 3400));
  if (Math.random() > chance) return false;                    // verpasst
  if (sp > 800 && Math.random() < 0.5) {                        // abgewehrt
    const away = awayDir(p);
    b.vx = away * (180 + Math.random() * 160);
    b.vy = (Math.random() - 0.5) * 360;
    b.fire = false;
    popup('PARIERT!', '#FFC233');
    return false;
  }
  popup('GEHALTEN!', '#FFC233');
  return true;
}

// Halbzeit / Spielende, Zeit läuft
function tickClock(dt) {
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    if (state.half === 1) {
      state.half = 2; state.timeLeft = HALF_TIME;
      popup('HALBZEIT', '#FF8A00', true);
      sfx('whistle');
      $('half').textContent = '2. HALBZEIT';
      state.running = false;
      const id = state.matchId;
      setTimeout(() => {
        if (id !== state.matchId || state.matchOver) return;
        halftimeBreak(); // Wechsel zur Halbzeit (subs.js), sonst direkt weiter
      }, 1800);
    } else {
      endGame();
    }
  }
}

function endGame() {
  state.running = false;
  state.matchOver = true;
  state.paused = true;
  sfx('whistle');
  const [a, b] = state.score;
  if (state.league) {
    const ctx = state.league;
    state.league = null;
    const ev = matchEvents();
    if (ctx.kind === 'cup') openCup(cupRecord(ctx, a, b, ev));
    else openLeague(leagueRecord(ctx, a, b, ev));
    return;
  }
  const txt = a > b ? `${teamName(0)} gewinnt!` : b > a ? `${teamName(1)} gewinnt!` : 'Unentschieden';
  showOverlay('ENDE', `${a} : ${b} – ${txt}`);
}

function showOverlay(title, text) {
  openMenu(title, text);
}

// league: Liga-Partie { round, idx } oder nichts für ein freies Spiel
function startMatch(league = null) {
  state.league = league;
  if (!league) state.matchNames = null;
  applyScoreboardNames();
  state.matchId++;
  state.matchActive = true;   // für die Aufstellung schon hier setzen
  buildLineup();
  musicKickoff();            // eigene Musik starten, falls so eingestellt
  state.score = [0, 0]; $('s0').textContent = 0; $('s1').textContent = 0;
  state.half = 1; state.timeLeft = HALF_TIME; $('half').textContent = '1. HALBZEIT';
  state.players = makePlayers();
  state.control = 4;
  state.popups = []; state.particles = [];
  state.goals = [];
  resetPositions(0);
  state.running = true;
  state.matchActive = true;
  state.matchOver = false;
  state.paused = false;
  input.pressed.length = 0;
  sfx('whistle');
  hideMenu();
}

// Hauptschleife -------------------------------------------------------
function frame(ts) {
  const dt = Math.min(0.05, (ts - state.lastTime) / 1000 || 0);
  state.lastTime = ts;
  if (state.running && !state.paused && ts >= state.pauseUntil) step(dt);
  render(ts / 1000, dt);
  updateAmbience();
  requestAnimationFrame(frame);
}

function step(dt) {
  const hp = humanPlayer();
  // Eingabe für menschlichen Spieler
  if (hp.slide <= 0) {
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (input.ax || input.ay) { dx = input.ax; dy = input.ay; } // Joystick (Touch)
    if (dx || dy) {
      const l = Math.hypot(dx, dy);
      const sp = MOVE_SPEED * staminaFactor(hp);
      hp.vx = (dx / l) * sp; hp.vy = (dy / l) * sp;
      hp.face = Math.atan2(dy, dx);
    } else { hp.vx = 0; hp.vy = 0; }
  }
  // Gedrückte Aktionen abarbeiten
  while (input.pressed.length) {
    const a = input.pressed.shift();
    if (a === 'pass') doPass(false);
    else if (a === 'cross') doPass(true);
    else if (a === 'slide') doSlide();
    else if (a === 'tackle') doTackle();
    else if (a === 'switch') doSwitch();
    else if (a === 'call') doCall();
  }
  // Schuss laden
  if (input.shoot) {
    state.charging = true;
    state.charge = Math.min(1, state.charge + dt / 1.1);
  } else if (state.charging) {
    if (state.ball.owner === state.control) doShoot(state.charge);
    state.charging = false; state.charge = 0;
  }
  // Spieler
  state.players.forEach((p, i) => {
    if (i !== state.control) aiPlayer(p, dt);
    integratePlayer(p, dt);
  });
  // Ball
  updateBall(dt);
  // Schleppe und Effekte
  state.trail.forEach((t) => t.t += dt);
  state.trail = state.trail.filter((t) => t.t < 0.25);
  tickStamina(dt);
  tickClock(dt);
}
