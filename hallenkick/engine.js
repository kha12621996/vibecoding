// Hallenkick – Spiellogik (5:5, Halle mit Banden)
const W = 960, H = 540;
const FL = 30, FR = 930, FT = 30, FB = 510;         // Hallenfeld innerhalb der Banden
const GOAL_TOP = 215, GOAL_BOT = 325;                // Toröffnung (y)
const R_P = 13, R_B = 7;
const G_ACC = 900;
let HALF_TIME = 90;                                // Sekunden pro Halbzeit
const MOVE_SPEED = 190;

// Schwierigkeit der CPU-Mannschaft (Team 1), sieben Stufen von Kreisliga bis Profiliga.
// Werte: Tempo, Denkpause (s), Schussquote, Zielungenauigkeit (px), Fehlerrate pro Sekunde am Ball,
// Torwart-Tempo (bestimmt auch die Haltechance), Grätschen-Neigung beim Pressing (pro Frame)
const DIFFS = {
  leicht:   { label: 'Kreisliga',    speed: 0.80, think: [1.2, 2.0],   shoot: 0.30, aim: 140, err: 0.08,  gk: 170, slide: 0.010 },
  mittel:   { label: 'Bezirksliga',  speed: 0.92, think: [0.8, 1.4],   shoot: 0.55, aim: 70,  err: 0.02,  gk: 220, slide: 0.010 },
  schwer:   { label: 'Landesliga',   speed: 1.04, think: [0.45, 0.9],  shoot: 0.80, aim: 25,  err: 0.004, gk: 280, slide: 0.010 },
  verband:  { label: 'Verbandsliga', speed: 1.07, think: [0.38, 0.75], shoot: 0.84, aim: 20,  err: 0.003, gk: 295, slide: 0.012 },
  ober:     { label: 'Oberliga',     speed: 1.10, think: [0.32, 0.62], shoot: 0.87, aim: 15,  err: 0.002, gk: 310, slide: 0.014 },
  regional: { label: 'Regionalliga', speed: 1.13, think: [0.26, 0.5],  shoot: 0.90, aim: 10,  err: 0.001, gk: 325, slide: 0.016 },
  profi:    { label: 'Profiliga',    speed: 1.17, think: [0.2, 0.4],   shoot: 0.93, aim: 6,   err: 0,     gk: 345, slide: 0.020 },
};
let DIFF = 'mittel';

const $ = (id) => document.getElementById(id);

const state = {
  running: false, ready: false, paused: false, matchActive: false, matchOver: false,
  half: 1, timeLeft: HALF_TIME,
  score: [0, 0], players: [], ball: null,
  control: 0,            // Index des menschlichen Spielers
  charge: 0, charging: false,
  popups: [], particles: [], trail: [],
  lastTime: 0, pauseUntil: 0, kickoffTeam: 0, matchId: 0,
  shake: 0,
  cheer: 0, cheerTeam: 0,  // Jubel der Zuschauer nach einem Tor
  touches: [],        // letzte Ballberührungen (Spieler-Index), für Torschütze/Vorlage
  goals: [],          // Tore der laufenden Partie
};

// Angriffsrichtung: Team 0 (Magenta) greift in Halbzeit 1 nach rechts an
function attackX(team) {
  const right = (state.half === 1) ? (team === 0) : (team === 1);
  return right ? FR : FL;
}
function ownGoalX(team) { return attackX(1 - team); }

// Aufstellung in eigener Hälfte: fx 0 = eigenes Tor, 1 = gegnerisches Tor; fy 0..1
const FORMATION = [
  [0.02, 0.5],   // Torwart
  [0.30, 0.28],
  [0.30, 0.72],
  [0.52, 0.40],
  [0.52, 0.60],
];

function homePos(team, idx) {
  const f = FORMATION[idx];
  const og = ownGoalX(team), ag = attackX(team);
  const x = og + (ag - og) * (f[0] * 0.5 + 0.02);
  const y = FT + (FB - FT) * f[1];
  return { x, y };
}

function makePlayers() {
  const list = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) {
      const hp = homePos(team, i);
      list.push({
        team, idx: i, gk: i === 0,
        x: hp.x, y: hp.y, vx: 0, vy: 0,
        face: attackX(team) > W / 2 ? 0 : Math.PI,
        cool: 0,          // Sperre nach Abgabe (Sekunden)
        slide: 0,         // Restzeit einer Grätsche
        slideDir: [0, 0],
        stun: 0,
        aiT: Math.random() * 0.5,
        num: i === 0 ? 1 : i + 1 + team * 5,
      });
    }
  }
  return list;
}

function resetPositions(kickTeam) {
  state.players.forEach((p) => {
    const hp = homePos(p.team, p.idx);
    p.x = hp.x; p.y = hp.y; p.vx = 0; p.vy = 0;
    p.face = attackX(p.team) > W / 2 ? 0 : Math.PI;
    p.slide = 0; p.cool = 0; p.stun = 0;
  });
  // Anstoß: Ball in die Mitte, Spieler des Anstoßteams nahe dran
  state.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: -1, spin: 0 };
  const kicker = state.players.find((p) => p.team === kickTeam && !p.gk && p.idx === 1);
  if (kicker) { kicker.x = W / 2 - (kickTeam === 0 ? 24 : -24); kicker.y = H / 2; kicker.face = kickTeam === 0 ? 0 : Math.PI; }
  state.trail = [];
  state.touches = [];
  state.pauseUntil = performance.now() + 900;
}

function ownerTeam() {
  const b = state.ball;
  return b.owner >= 0 ? state.players[b.owner].team : -1;
}

function popup(text, color, big = false) {
  state.popups.push({ text, color, t: 0, big });
}

function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 220;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: 0.5 + Math.random() * 0.4, color });
  }
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

// Ball wird von einem Spieler am Fuß geführt
function attachBall(p) {
  const b = state.ball;
  const d = Math.cos(p.face), e = Math.sin(p.face);
  b.x = p.x + d * 16; b.y = p.y + e * 16;
  b.vx = p.vx; b.vy = p.vy; b.z = 0; b.vz = 0;
}

// Ball abgeben (Schuss, Pass, Flanke)
// Ballberührung eines Spielers merken (doppelte direkt hintereinander zählen einmal)
function touch(p) {
  const i = state.players.indexOf(p), t = state.touches;
  if (i < 0 || t[t.length - 1] === i) return;
  t.push(i);
  if (t.length > 6) t.shift();
}

function kick(p, dirX, dirY, speed, lift = 0) {
  touch(p);
  const b = state.ball;
  const len = Math.hypot(dirX, dirY) || 1;
  b.owner = -1;
  b.x = p.x + (dirX / len) * 16; b.y = p.y + (dirY / len) * 16;
  b.vx = (dirX / len) * speed; b.vy = (dirY / len) * speed;
  b.vz = lift; b.z = lift > 0 ? 2 : 0;
  b.saveTry = null;
  p.cool = 0.35;
  if (typeof sfx === 'function') sfx('kick');
}

function nearestIdx(list, x, y) {
  let best = -1, bd = Infinity;
  list.forEach((p) => {
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = p.idx; }
  });
  return best;
}

function moveTowards(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) { p.vx = 0; p.vy = 0; return; }
  const s = Math.min(speed, d / Math.max(dt, 1e-3));
  p.vx = (dx / d) * s; p.vy = (dy / d) * s;
  p.face = Math.atan2(dy, dx);
}
