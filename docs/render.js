// Hallenkick – Zeichnen auf dem Canvas (Designfarben: Schwarz, Weiß, Magenta, Orange, Blau, Gold)
const canvas = $('pitch');
const ctx = canvas.getContext('2d');

const SKINS = ['#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#FFDBAC'];
const HAIRS = ['#15151B', '#4A2F1B', '#8A5A2B', '#D9B26A'];

// Tribünen rund um die Halle: die Spielwelt (0..W, 0..H) bleibt gleich, die Zeichenfläche ist größer
const VIEW = { l: 30, r: 30, t: 72, b: 44 };
const VW = W + VIEW.l + VIEW.r, VH = H + VIEW.t + VIEW.b;   // 1020 × 656

// Bildschirmpixel pro Spielwelt-Einheit; auf dem Handy deutlich kleiner als 1
let viewScale = 1;

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 0) viewScale = rect.width / VW;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const sx = canvas.width / VW, sy = canvas.height / VH;
  ctx.setTransform(sx, 0, 0, sy, VIEW.l * sx, VIEW.t * sy);
}

// --- Zuschauer ---------------------------------------------------------------
// side 0/1 = Fans von Team 0/1 (tragen dessen Farbe), 2 = neutral
const FAN_SHIRTS = ['#F5F5F5', '#6E6E7A', '#3A3A46', '#C9C9D1', '#8A5A2B', '#2E4A7A'];
const FANS = [];
(function makeFans() {
  let seed = 20261219;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = (x, y, homeSide) => {
    const r = rnd();
    FANS.push({
      x: x + rnd() * 2, y, ph: rnd() * Math.PI * 2,
      side: r < 0.42 ? homeSide : r < 0.74 ? 1 - homeSide : 2,
      skin: SKINS[Math.floor(rnd() * SKINS.length)],
      shirt: FAN_SHIRTS[Math.floor(rnd() * FAN_SHIRTS.length)],
      flag: rnd() < 0.035,
    });
  };
  // Haupttribüne oben (6 Reihen), Gegentribüne unten (3 Reihen), Ränge hinter den Toren
  for (let y = -VIEW.t + 11; y <= -7; y += 11)
    for (let x = -VIEW.l + 5; x < W + VIEW.r - 5; x += 9 + rnd() * 2) if (rnd() > 0.07) add(x, y, x < W / 2 ? 0 : 1);
  for (let y = H + 12; y <= H + VIEW.b - 4; y += 11)
    for (let x = -VIEW.l + 5; x < W + VIEW.r - 5; x += 9 + rnd() * 2) if (rnd() > 0.1) add(x, y, x < W / 2 ? 0 : 1);
  [[-VIEW.l + 6, -6, 0], [W + 6, W + VIEW.r - 6, 1]].forEach(([x0, x1, s]) => {
    for (let x = x0; x <= x1; x += 9)
      for (let y = 6; y < H - 2; y += 11 + rnd() * 2) if (rnd() > 0.12) add(x, y, s);
  });
})();

function drawStands(t) {
  // Tribünenstufen
  ctx.fillStyle = '#121218';
  ctx.fillRect(-VIEW.l, -VIEW.t, VW, VH);
  ctx.fillStyle = '#1A1A22';
  for (let y = -VIEW.t + 14; y < 0; y += 11) ctx.fillRect(-VIEW.l, y, VW, 2);
  for (let y = H + 15; y < H + VIEW.b; y += 11) ctx.fillRect(-VIEW.l, y, VW, 2);
  // Flutlicht-Schein an den Ecken
  [[-VIEW.l, -VIEW.t], [W + VIEW.r, -VIEW.t]].forEach(([x, y]) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, 260);
    g.addColorStop(0, 'rgba(255,248,220,0.16)');
    g.addColorStop(1, 'rgba(255,248,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 260, y - 10, 520, 300);
  });

  const cheer = state.cheer > 0;
  const shirt = [readableColor(teamColor(0)), readableColor(teamColor(1))];
  for (const f of FANS) {
    const hype = cheer && (f.side === state.cheerTeam || (f.side === 2 && f.ph < 1.2));
    const dy = hype ? -Math.abs(Math.sin(t * 11 + f.ph)) * 4 : Math.sin(t * 1.6 + f.ph) * 0.5;
    const y = f.y + dy;
    const col = f.side < 2 ? shirt[f.side] : f.shirt;
    if (f.flag && f.side < 2) {
      // Fahne an der Stange, weht leicht
      ctx.fillStyle = '#B8B8C4';
      ctx.fillRect(f.x + 2, y - 15, 1, 12);
      ctx.fillStyle = col;
      ctx.fillRect(f.x + 3, y - 15 + Math.sin(t * 4 + f.ph), 9, 6);
    }
    ctx.fillStyle = col;
    ctx.fillRect(f.x - 3, y - 2, 6, 6);           // Oberkörper
    if (hype) {                                    // Arme hoch
      ctx.fillRect(f.x - 4.5, y - 8, 1.5, 6);
      ctx.fillRect(f.x + 3, y - 8, 1.5, 6);
    }
    ctx.fillStyle = f.skin;
    ctx.fillRect(f.x - 2, y - 6, 4, 4);           // Kopf
  }
}

function drawHall() {
  // Rasen
  ctx.fillStyle = '#2E7D32';
  ctx.fillRect(0, 0, W, H);
  // Mähstreifen
  ctx.fillStyle = '#388E3C';
  for (let x = FL; x < FR; x += 60) ctx.fillRect(x, FT, 30, FB - FT);
  // Bahnlinien
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(FL, FT, FR - FL, FB - FT);
  ctx.beginPath(); ctx.moveTo(W / 2, FT); ctx.lineTo(W / 2, FB); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 58, 0, Math.PI * 2); ctx.stroke();
  // Strafräume
  ctx.strokeRect(FL, H / 2 - 110, 110, 220);
  ctx.strokeRect(FR - 110, H / 2 - 110, 110, 220);
  // Banden (Hallenwand)
  ctx.fillStyle = '#2A2A33';
  ctx.fillRect(0, 0, W, FT); ctx.fillRect(0, FB, W, H - FB);
  ctx.fillRect(0, 0, FL, GOAL_TOP); ctx.fillRect(0, GOAL_BOT, FL, H - GOAL_BOT);
  ctx.fillRect(FR, 0, W - FR, GOAL_TOP); ctx.fillRect(FR, GOAL_BOT, W - FR, H - GOAL_BOT);
  // Tore mit Netz
  drawGoal(FL, -1);
  drawGoal(FR, 1);
}

function drawGoal(x, dir) {
  const depth = 22 * dir;
  ctx.fillStyle = 'rgba(245,245,245,0.08)';
  ctx.fillRect(Math.min(x, x + depth), GOAL_TOP, Math.abs(depth), GOAL_BOT - GOAL_TOP);
  ctx.strokeStyle = 'rgba(245,245,245,0.3)';
  ctx.lineWidth = 1;
  for (let y = GOAL_TOP; y <= GOAL_BOT; y += 8) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + depth, y); ctx.stroke();
  }
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + depth, GOAL_TOP); ctx.lineTo(x, GOAL_TOP); ctx.lineTo(x, GOAL_BOT); ctx.lineTo(x + depth, GOAL_BOT);
  ctx.stroke();
}

function shadow(x, y, r, a = 0.35) {
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.6, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
}

// Spielerfigur im Stil der 90er-Sportspiele: Trikot, weiße Hose, Stutzen, Kopf mit Haar
function kitColors(p) {
  if (p.gk) return { shirt: '#FFC233', trim: '#0B0B0E', shorts: '#2A2A33', socks: '#FFC233' };
  const c = teamColor(p.team);
  return { shirt: c, trim: '#F5F5F5', shorts: '#F5F5F5', socks: c };
}

function line(x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function drawSprite(p, t, moving) {
  const k = kitColors(p);
  const skin = playerSkin(p);
  const hair = HAIRS[(p.idx + p.team) % HAIRS.length];
  const phase = moving ? t * 13 + p.idx : 0;
  const step = moving ? Math.sin(phase) * 4 : 0;
  const bob = moving ? Math.abs(Math.cos(phase)) * -1.2 : 0;
  const dir = Math.cos(p.face) >= 0 ? 1 : -1; // Blick nach rechts oder links

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(dir, 1);
  const O = '#0B0B0E';

  // Beine (Hose endet über den Knien, Stutzen in Teamfarbe)
  line(-2, -12 + bob, -2 + step, -1, 4.2, skin);
  line(2, -12 + bob, 2 - step, -1, 4.2, skin);
  line(-2 + step * 0.6, -6 + bob, -2 + step, -1, 4.6, k.socks);
  line(2 - step * 0.6, -6 + bob, 2 - step, -1, 4.6, k.socks);
  // Schuhe
  ctx.fillStyle = O;
  ctx.beginPath(); ctx.ellipse(-2 + step + 2, 0, 3, 1.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(2 - step + 2, 0, 3, 1.6, 0, 0, Math.PI * 2); ctx.fill();

  // Hose
  ctx.fillStyle = k.shorts; ctx.strokeStyle = O; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.rect(-6, -18 + bob, 12, 8); ctx.fill(); ctx.stroke();

  // Arme (gegengleich zu den Beinen)
  line(-6, -25 + bob, -8 - step * 0.8, -17 + bob, 3.4, skin);
  line(6, -25 + bob, 8 + step * 0.8, -17 + bob, 3.4, skin);
  if (p.gk) {
    ctx.fillStyle = '#F5F5F5';
    ctx.beginPath(); ctx.arc(-8 - step * 0.8, -16 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8 + step * 0.8, -16 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
  }

  // Trikot mit Kragen und Streifen
  ctx.fillStyle = k.shirt; ctx.strokeStyle = O; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7, -18 + bob); ctx.lineTo(-7.5, -26 + bob); ctx.quadraticCurveTo(0, -30 + bob, 7.5, -26 + bob);
  ctx.lineTo(7, -18 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = k.trim;
  ctx.beginPath(); ctx.rect(-7, -20 + bob, 14, 1.8); ctx.fill();
  // Rückennummer (sichtbar bei Blickrichtung rechts von hinten)
  ctx.fillStyle = p.gk ? '#0B0B0E' : '#FFFFFF';
  ctx.font = '800 8px Barlow Condensed, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), -1, -23 + bob);

  // Kopf mit Haaren (weibliche Figur: längere Haare am Hinterkopf und Pferdeschwanz, der beim Laufen schwingt)
  const female = playerGender(p) === 'f';
  if (female) {
    const sway = moving ? Math.sin(phase) * 1.4 : 0;
    ctx.fillStyle = hair; ctx.strokeStyle = O; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(-5.6 + sway * 0.4, -29.5 + bob, 2.4, 4.6, 0.45 + sway * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-1.5, -31 + bob, 4.6, 4.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = skin; ctx.strokeStyle = O; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(1, -33 + bob, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = hair;
  if (female) { ctx.beginPath(); ctx.arc(1, -33.6 + bob, 5.6, Math.PI * 0.8, Math.PI * 1.97); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(1, -34 + bob, 5.3, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); }
  ctx.fillStyle = O;
  ctx.beginPath(); ctx.arc(3, -33.5 + bob, 0.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPlayer(p, isControl, t) {
  if (p.slide > 0) {
    // Grätsche: Figur liegt gestreckt in Laufrichtung
    const k = kitColors(p);
    shadow(p.x, p.y, 18, 0.3);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.slideDir[1], p.slideDir[0]));
    ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 1.2;
    ctx.fillStyle = k.shirt; ctx.beginPath(); ctx.rect(-6, -6, 16, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = k.shorts; ctx.beginPath(); ctx.rect(-14, -5, 9, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = playerSkin(p);
    if (playerGender(p) === 'f') { // Haare wehen bei der Grätsche nach hinten
      ctx.fillStyle = HAIRS[(p.idx + p.team) % HAIRS.length];
      ctx.beginPath(); ctx.ellipse(8.5, 0, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = playerSkin(p);
    }
    ctx.beginPath(); ctx.arc(13, 0, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    line(-14, -2, -22, -4, 4, k.socks);
    line(-14, 2, -22, 4, 4, k.socks);
    ctx.restore();
    return;
  }
  shadow(p.x, p.y, 12);
  const moving = Math.hypot(p.vx, p.vy) > 25;
  drawSprite(p, t, moving);
  const tagTop = drawNameTag(p, isControl);
  if (isControl) {
    // Markierung des gesteuerten Spielers (über dem Namensschild)
    const bob = Math.sin(t * 6) * 2;
    const tip = tagTop - 3 + bob;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(p.x, tip); ctx.lineTo(p.x - 6, tip - 9); ctx.lineTo(p.x + 6, tip - 9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 13, 6, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

// Mindestgröße der Namen in echten Bildschirmpixeln, damit sie auch auf dem Handy lesbar bleiben
const NAME_MIN_PX = 9, NAME_MIN_PX_CONTROL = 10.5;

// Namensschild über dem Spieler; der gesteuerte Spieler wird hervorgehoben.
// Gibt die Oberkante des Schilds zurück (für die Markierung darüber).
function drawNameTag(p, isControl) {
  const name = playerName(p);
  const s = Math.max(0.05, viewScale);
  const size = isControl ? Math.max(12, NAME_MIN_PX_CONTROL / s) : Math.max(10, NAME_MIN_PX / s);
  ctx.font = `${isControl ? 800 : 600} ${size}px Inter, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const pad = size * 0.5, h = size * 1.4;
  const w = ctx.measureText(name).width + pad * 2;
  const bottom = p.y - 39;            // knapp über dem Kopf
  const top = bottom - h, y = bottom - h / 2;
  ctx.fillStyle = isControl ? '#FFFFFF' : 'rgba(11,11,14,0.75)';
  ctx.fillRect(p.x - w / 2, top, w, h);
  ctx.fillStyle = isControl ? '#0B0B0E' : readableColor(teamColor(p.team));
  ctx.fillText(name, p.x, y + size * 0.05);
  return top;
}

function drawBall() {
  const b = state.ball;
  const hot = b.fire || Math.hypot(b.vx, b.vy) > 900;
  shadow(b.x, b.y, R_B, 0.4);
  const lift = b.z * 0.9;
  const bx = b.x, by = b.y - lift;
  if (hot) {
    ctx.fillStyle = 'rgba(255,138,0,0.45)';
    ctx.beginPath(); ctx.arc(bx, by, R_B + 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = hot ? '#FF8A00' : '#FFFFFF';
  ctx.beginPath(); ctx.arc(bx, by, R_B, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0B0B0E'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(bx - 2, by - 2, 2.5, 0, Math.PI * 2); ctx.stroke();
}

function drawTrail() {
  state.trail.forEach((t) => {
    const a = 1 - t.t / 0.25;
    ctx.fillStyle = t.fire ? `rgba(255,45,149,${a * 0.6})` : `rgba(255,138,0,${a * 0.35})`;
    ctx.beginPath(); ctx.arc(t.x, t.y, R_B * (0.4 + a * 0.6), 0, Math.PI * 2); ctx.fill();
  });
}

function drawParticles(dt) {
  state.particles.forEach((q) => {
    q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt;
    q.vx *= 0.9; q.vy *= 0.9;
    const a = Math.max(0, 1 - q.t / q.life);
    ctx.fillStyle = q.color;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(q.x, q.y, 3 * a + 1, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  state.particles = state.particles.filter((q) => q.t < q.life);
}

function drawPopups(dt) {
  state.popups.forEach((p) => p.t += dt);
  state.popups = state.popups.filter((p) => p.t < 1.4);
  state.popups.forEach((p, i) => {
    const a = Math.min(1, (1.4 - p.t) * 2.5);
    const size = p.big ? 64 : 34;
    const y = 120 + i * 54 - Math.min(p.t, 0.4) * 40; // mehrere Meldungen untereinander
    ctx.globalAlpha = a;
    ctx.font = `italic 800 ${size}px Barlow Condensed, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = '#0B0B0E';
    ctx.strokeText(p.text, W / 2, y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, W / 2, y);
    ctx.globalAlpha = 1;
  });
}

function render(t, dt) {
  ctx.save();
  if (state.shake > 0) {
    state.shake -= dt;
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }
  ctx.clearRect(-VIEW.l - 20, -VIEW.t - 20, VW + 40, VH + 40);
  if (state.cheer > 0) state.cheer -= dt;
  drawStands(t);
  drawHall();
  drawTrail();
  // Tiefensortierung: Figuren weiter unten im Bild werden später gezeichnet
  const order = state.players.map((p, i) => i).sort((a, b) => state.players[a].y - state.players[b].y);
  order.forEach((i) => {
    drawPlayer(state.players[i], i === state.control, t);
  });
  drawBall();
  drawParticles(dt);
  drawPopups(dt);
  ctx.restore();
  // Power-Anzeige
  const pw = $('power');
  pw.classList.toggle('on', state.charging);
  $('powerFill').style.width = (state.charge * 100).toFixed(0) + '%';
  // Uhr
  const s = Math.max(0, Math.ceil(state.timeLeft));
  $('time').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
