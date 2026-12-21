// Hallenkick – Update pro Frame: Bewegung, KI, Ball, Aktionen
const input = { up: false, down: false, left: false, right: false, shoot: false, ax: 0, ay: 0, pressed: [] }; // ax/ay: Joystick

function humanPlayer() { return state.players[state.control]; }

function controlNearestToBall(team) {
  const b = state.ball;
  let best = -1, bd = Infinity;
  state.players.forEach((p, i) => {
    if (p.team !== team || p.gk) return;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

// --- Aktionen des menschlichen Spielers ---------------------------------
function doSwitch() {
  const cur = humanPlayer();
  const b = state.ball;
  let best = -1, bd = Infinity;
  state.players.forEach((p, i) => {
    if (p.team !== 0 || p.gk || p === cur) return;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bd) { bd = d; best = i; }
  });
  if (best >= 0) { state.control = best; burst(state.players[best].x, state.players[best].y, '#FFC233', 6); }
}

function doPass(lob) {
  const p = humanPlayer();
  if (state.ball.owner !== state.control) return; // Pass/Flanke nur mit Ball am Fuß
  let target = null, bestScore = -Infinity;
  state.players.forEach((q) => {
    if (q.team !== p.team || q === p || q.gk) return;
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
    if (d > 420) return;
    const ang = Math.cos(Math.atan2(dy, dx) - p.face);
    let sc = ang * 2 - d / 400;
    if (lob) sc += (q.x - p.x) * (attackX(0) > W / 2 ? 1 : -1) / 300 + 0.5; // Flanke: nach vorne
    if (sc > bestScore) { bestScore = sc; target = q; }
  });
  if (lob) {
    const tx = target ? target.x : (attackX(p.team) > W / 2 ? W - 170 : 170);
    const ty = target ? target.y : H / 2 + (Math.random() - 0.5) * 120;
    // Flugzeit ca. 2 * lift / G_ACC = 0,67 s; Tempo so wählen, dass der Ball in dieser Zeit ankommt
    const T = 0.7, lift = 300;
    kick(p, tx - p.x, ty - p.y, Math.max(200, dist(p.x, p.y, tx, ty) / T), lift);
    popup('FLANKE', '#FF8A00');
  } else {
    const aimX = target ? target.x + (target.vx || 0) * 0.3 : p.x + Math.cos(p.face) * 200;
    const aimY = target ? target.y + (target.vy || 0) * 0.3 : p.y + Math.sin(p.face) * 200;
    kick(p, aimX - p.x, aimY - p.y, 460);
  }
}

function doShoot(charge) {
  const p = humanPlayer();
  const goalX = attackX(p.team), goalY = H / 2;
  // leichtes Zielen Richtung Tormitte, wenn man in der Nähe ist
  let ang = p.face;
  if (Math.abs(goalX - p.x) < 320) {
    ang = Math.atan2(goalY - p.y, goalX - p.x) * 0.7 + p.face * 0.3;
  }
  const power = 380 + 820 * charge;
  kick(p, Math.cos(ang), Math.sin(ang), power);
  if (charge > 0.9) {
    state.ball.fire = true;
    popup('FEUER-SCHUSS!', '#FF2D95', true);
    state.shake = 0.25;
    burst(p.x, p.y, '#FF8A00', 26);
  } else {
    burst(p.x, p.y, '#FFC233', 8);
  }
}

// Anspiel: Der Mitspieler am Ball passt sofort zum gesteuerten Spieler
function doCall() {
  const me = humanPlayer();
  const b = state.ball;
  if (b.owner < 0 || state.players[b.owner].team !== me.team) {
    popup('Ball nicht im Team', '#B8B8C4');
    return;
  }
  const carrier = state.players[b.owner];
  if (carrier === me) return;
  // Leicht vorhalten, damit der Ball dort ankommt, wo der Spieler hinläuft
  const tx = me.x + me.vx * 0.3, ty = me.y + me.vy * 0.3;
  kick(carrier, tx - carrier.x, ty - carrier.y, 440);
  popup('ANSPIEL!', '#2BA8FF');
}

function doTackle() {
  const p = humanPlayer();
  const b = state.ball;
  const owner = b.owner;
  if (owner < 0) return;
  const o = state.players[owner];
  if (o.team === p.team || dist(p.x, p.y, o.x, o.y) > 34) return;
  if (Math.random() < 0.5) {
    stealBall(p);
    popup('TACKLING!', '#2BA8FF');
  } else {
    o.stun = 0.25;
    popup('Abgeprallt', '#B8B8C4');
  }
}

function doSlide() {
  const p = humanPlayer();
  p.slide = 0.4;
  p.slideDir = [Math.cos(p.face), Math.sin(p.face)];
  popup('GRÄTSCHE', '#FFC233');
}

function stealBall(p) {
  state.ball.owner = -1;
  attachBall(p);
  state.ball.owner = state.players.indexOf(p);
  touch(p);
}

// Grätsche gegen den Ballführenden: Ball wird weggespitzelt, gelegentlich Foul
function slideTackles() {
  const b = state.ball;
  if (b.owner < 0) return;
  const o = state.players[b.owner];
  for (const p of state.players) {
    if (p.slide <= 0 || p.team === o.team) continue;
    if (dist(p.x, p.y, b.x, b.y) > 20 && dist(p.x, p.y, o.x, o.y) > 24) continue;
    p.slide = 0; // Grätsche endet beim Kontakt
    sfx('tackle');
    if (Math.random() < 0.15) {
      popup('FOUL!', '#E10600');
      p.stun = 0.6;
      return;
    }
    b.owner = -1;
    touch(p);
    b.vx = p.slideDir[0] * 260 + (Math.random() - 0.5) * 80;
    b.vy = p.slideDir[1] * 260 + (Math.random() - 0.5) * 80;
    b.z = 0; b.vz = 0;
    o.stun = 0.5; o.cool = 0.5;
    popup('GEGRÄTSCHT!', '#FFC233');
    return;
  }
}

// --- Physik -----------------------------------------------------------
function integratePlayer(p, dt) {
  p.cool = Math.max(0, p.cool - dt);
  p.stun = Math.max(0, p.stun - dt);
  if (p.slide > 0) {
    p.slide -= dt;
    p.vx = p.slideDir[0] * 420; p.vy = p.slideDir[1] * 420;
  } else if (p.stun > 0) {
    p.vx = 0; p.vy = 0; // betäubt: steht kurz still
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.x = Math.min(FR - R_P, Math.max(FL + R_P, p.x));
  p.y = Math.min(FB - R_P, Math.max(FT + R_P, p.y));
  if (p.slide <= 0) { p.vx *= 0.82; p.vy *= 0.82; }
}

// Liegt der Ball (Mittelpunkt) hinter einer Torlinie zwischen den Pfosten? Dann darf ihn niemand mehr greifen.
function ballOverLine() {
  const b = state.ball;
  return (b.x <= FL || b.x >= FR) && b.y > GOAL_TOP && b.y < GOAL_BOT;
}

// Torlinien-Regel: Ein Tor zählt, sobald der Ball die weiße Torlinie zwischen den Pfosten überquert.
// Geprüft wird die ganze Strecke dieses Bildes (px/py → aktuelle Position), damit auch harte
// Schrägschüsse ins Eck zählen, die am Ende des Bildes schon wieder außerhalb der Torhöhe wären.
function checkGoalLine(px, py) {
  const b = state.ball;
  for (const [line, dir] of [[FL, -1], [FR, 1]]) {
    const over = dir < 0 ? b.x <= line : b.x >= line;
    if (!over) continue;
    const before = dir < 0 ? px > line : px < line;
    const y = before ? py + (b.y - py) * ((px - line) / (px - b.x)) : b.y; // Höhe beim Überqueren
    if (y > GOAL_TOP && y < GOAL_BOT) {
      // Ball zappelt im Netz
      b.x = line + dir * 12;
      b.y = Math.min(GOAL_BOT - R_B, Math.max(GOAL_TOP + R_B, y));
      b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
      scoreGoal(attackX(0) === line ? 0 : 1); // Tor für das Team, das auf dieses Tor angreift
      return true;
    }
  }
  return false;
}

function updateBall(dt) {
  const b = state.ball;
  slideTackles();
  if (b.owner >= 0) {
    const p = state.players[b.owner];
    attachBall(p);
    return;
  }
  // Fang-Ball: Spieler nahe am Ball nimmt ihn an
  if (b.z < 4) {
    state.players.forEach((p, i) => {
      if (b.owner >= 0 || p.cool > 0 || b.z > 4) return;
      if (dist(p.x, p.y, b.x, b.y) < 18) {
        if (ballOverLine()) return; // hinter der Torlinie: schon Tor, nicht mehr annehmbar
        if (p.gk && b.vx * b.vx + b.vy * b.vy > 450 * 450) return; // harte Schüsse: keeperSaves() in ai.js
        b.owner = i; b.vx *= 0.3; b.vy *= 0.3; b.fire = false;
        touch(p);
      }
    });
  }
  if (b.owner >= 0) return;
  // Luft
  if (b.z > 0 || b.vz > 0) {
    b.vz -= G_ACC * dt; b.z += b.vz * dt;
    if (b.z <= 0) { b.z = 0; b.vz = -b.vz * 0.35; if (b.vz < 40) b.vz = 0; }
  }
  const px = b.x, py = b.y;
  b.x += b.vx * dt; b.y += b.vy * dt;
  const fric = Math.pow(b.z > 0 ? 0.997 : 0.985, dt * 60);
  b.vx *= fric; b.vy *= fric;
  if (b.z === 0 && b.vz === 0 && Math.hypot(b.vx, b.vy) < 4) { b.vx = 0; b.vy = 0; }
  // Banden (Halle): oben/unten immer, links/rechts außer Tor-Öffnung
  if (b.y < FT + R_B) { b.y = FT + R_B; b.vy = Math.abs(b.vy) * 0.8; }
  if (b.y > FB - R_B) { b.y = FB - R_B; b.vy = -Math.abs(b.vy) * 0.8; }
  // Tor? (vor den Banden prüfen, sonst würde ein Ball ins Eck an der Bande abprallen)
  if (checkGoalLine(px, py)) return;
  // Banden links/rechts neben dem Tor; knapp neben dem Tor ist das der Pfosten
  const inGoalY = b.y > GOAL_TOP && b.y < GOAL_BOT;
  const sideHit = (b.x < FL + R_B || b.x > FR - R_B) && !inGoalY;
  if (sideHit) {
    const nearPost = Math.min(Math.abs(b.y - GOAL_TOP), Math.abs(b.y - GOAL_BOT)) < R_B + 3;
    if (nearPost && Math.abs(b.vx) > 250) { popup('PFOSTEN!', '#FFFFFF'); sfx('post'); }
    if (b.x < FL + R_B) { b.x = FL + R_B; b.vx = Math.abs(b.vx) * 0.8; }
    else { b.x = FR - R_B; b.vx = -Math.abs(b.vx) * 0.8; }
  }
  // Schleppe
  if (Math.hypot(b.vx, b.vy) > 300) state.trail.push({ x: b.x, y: b.y, t: 0, fire: !!b.fire });
}
