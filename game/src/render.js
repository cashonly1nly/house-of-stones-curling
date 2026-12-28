// Canvas rendering: pebbled ice, the house, stones with shadows, brush
// trails, aim guide, scoreboard panel and overlays. Pure drawing — all
// game state lives in main.js.
import {
  W, H, SHEET, CENTER_Y, HACK_X, HOG_X, BACK_X, TEE, HOUSE_R, STONE_R,
  TEAMS, DIFFICULTY, speedForPower,
} from './config.js';
import { predictPath, distToTee } from './physics.js';

// Deterministic pseudo-random for ice texture so every load looks alike.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

let iceCanvas = null;
function makeIce() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rand = rng(20261228);
  // Rink surround.
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#10233b'); bg.addColorStop(1, '#0a1626');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // Sheet ice with a soft sheen running down its length.
  const ice = g.createLinearGradient(SHEET.x, 0, SHEET.x + SHEET.w, 0);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(0.45, '#eef7fc');
  ice.addColorStop(0.78, '#e2f0f8'); ice.addColorStop(1, '#d4e8f3');
  g.fillStyle = ice;
  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); g.fill();
  g.save();
  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); g.clip();
  // Pebble: thousands of tiny frost dots.
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.x + rand() * SHEET.w, y = SHEET.y + rand() * SHEET.h;
    g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,190,215,0.35)';
    g.beginPath(); g.arc(x, y, 0.8 + rand() * 1.5, 0, 7); g.fill();
  }
  // Skate scratches and old stone tracks.
  g.strokeStyle = 'rgba(140,175,200,0.28)'; g.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const x = SHEET.x + rand() * SHEET.w, y = SHEET.y + rand() * SHEET.h;
    const len = 30 + rand() * 150, a = (rand() - 0.5) * 0.35;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
  // Faint swept lanes.
  for (let i = 0; i < 7; i++) {
    const y = SHEET.y + 70 + rand() * (SHEET.h - 140);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 22;
    g.beginPath(); g.moveTo(SHEET.x + 60, y);
    g.bezierCurveTo(380, y + (rand() - 0.5) * 90, 640, y + (rand() - 0.5) * 90, SHEET.x + SHEET.w - 40, y);
    g.stroke();
  }
  g.restore();
  iceCanvas = c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawHouse(g) {
  const rings = [
    [HOUSE_R[0], '#2b6cb0'], [HOUSE_R[1], '#f4fafd'],
    [HOUSE_R[2], '#d7263d'], [HOUSE_R[3], '#f4fafd'],
  ];
  for (const [r, color] of rings) {
    g.beginPath(); g.arc(TEE.x, TEE.y, r, 0, 7);
    g.fillStyle = color; g.fill();
    g.strokeStyle = 'rgba(20,50,80,0.35)'; g.lineWidth = 1.5; g.stroke();
  }
  // Button dot + tee cross.
  g.fillStyle = '#d7263d';
  g.beginPath(); g.arc(TEE.x, TEE.y, 4, 0, 7); g.fill();
}

function drawLines(g) {
  g.save();
  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); g.clip();
  drawHouse(g);
  // Centre line.
  g.strokeStyle = 'rgba(43,108,176,0.4)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(SHEET.x, CENTER_Y); g.lineTo(SHEET.x + SHEET.w, CENTER_Y); g.stroke();
  // Tee line through the house.
  g.strokeStyle = 'rgba(43,108,176,0.55)';
  g.beginPath(); g.moveTo(TEE.x, SHEET.y); g.lineTo(TEE.x, SHEET.y + SHEET.h); g.stroke();
  // Hog line (thick red) and back line.
  g.fillStyle = 'rgba(215,38,61,0.85)';
  g.fillRect(HOG_X - 3, SHEET.y, 6, SHEET.h);
  g.fillStyle = 'rgba(43,108,176,0.8)';
  g.fillRect(BACK_X - 2, SHEET.y, 4, SHEET.h);
  // Hack: two footholds at the delivery end.
  g.fillStyle = '#33475e';
  roundRect(g, HACK_X - 26, CENTER_Y - 34, 34, 12, 5); g.fill();
  roundRect(g, HACK_X - 26, CENTER_Y + 22, 34, 12, 5); g.fill();
  g.restore();
  // Sheet border + labels.
  g.strokeStyle = 'rgba(120,180,220,0.6)'; g.lineWidth = 2;
  roundRect(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18); g.stroke();
  g.fillStyle = 'rgba(230,244,252,0.85)';
  g.font = '600 13px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('HOG LINE', HOG_X, SHEET.y - 10);
  g.fillText('BACK LINE', BACK_X, SHEET.y - 10);
  g.fillText('THE HOUSE', TEE.x, SHEET.y + SHEET.h + 26);
  g.fillText('HACK', HACK_X - 8, SHEET.y + SHEET.h + 26);
}

export function drawStone(g, s, opts = {}) {
  const team = TEAMS[s.team];
  // Shadow.
  g.beginPath(); g.ellipse(s.x + 4, s.y + 6, STONE_R, STONE_R * 0.82, 0, 0, 7);
  g.fillStyle = 'rgba(15,40,65,0.28)'; g.fill();
  // Granite body.
  const grad = g.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
  grad.addColorStop(0, '#fdfefe'); grad.addColorStop(0.55, '#c9d4dc'); grad.addColorStop(1, '#7e8f9c');
  g.beginPath(); g.arc(s.x, s.y, STONE_R, 0, 7);
  g.fillStyle = grad; g.fill();
  g.strokeStyle = 'rgba(40,60,80,0.55)'; g.lineWidth = 1.4; g.stroke();
  // Running band.
  g.beginPath(); g.arc(s.x, s.y, STONE_R - 3.5, 0, 7);
  g.strokeStyle = 'rgba(90,110,128,0.5)'; g.lineWidth = 2; g.stroke();
  // Handle: coloured grip rotated by the stone's turn.
  g.save();
  g.translate(s.x, s.y); g.rotate(s.angle);
  g.fillStyle = team.dark;
  roundRect(g, -11, -4.5, 22, 9, 4.5); g.fill();
  const hg = g.createLinearGradient(0, -5, 0, 5);
  hg.addColorStop(0, team.light); hg.addColorStop(0.5, team.main); hg.addColorStop(1, team.dark);
  g.fillStyle = hg;
  roundRect(g, -11, -4.5, 22, 7, 3.5); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fill();
  g.restore();
  if (opts.ring) {
    g.beginPath(); g.arc(s.x, s.y, STONE_R + 6, 0, 7);
    g.strokeStyle = opts.ring; g.lineWidth = 3;
    g.setLineDash([7, 5]); g.stroke(); g.setLineDash([]);
  }
}

// Shiny swept lane behind the stone + two animated brush heads in front.
function drawBrush(g, state) {
  const trail = state.brushTrail;
  if (trail.length > 1) {
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 40;
    g.beginPath(); g.moveTo(trail[0].x, trail[0].y);
    for (const p of trail) g.lineTo(p.x, p.y);
    g.stroke();
    g.strokeStyle = 'rgba(140,205,245,0.5)'; g.lineWidth = 26;
    g.beginPath(); g.moveTo(trail[0].x, trail[0].y);
    for (const p of trail) g.lineTo(p.x, p.y);
    g.stroke();
    // Brush streaks along the lane.
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2;
    for (let i = 2; i < trail.length; i += 2) {
      const p = trail[i], q = trail[i - 2];
      const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
      const px = -dy / d, py = dx / d;
      for (const off of [-13, -5, 4, 12]) {
        g.beginPath();
        g.moveTo(p.x + px * off - dx * 0.6, p.y + py * off - dy * 0.6);
        g.lineTo(p.x + px * off, p.y + py * off);
        g.stroke();
      }
    }
    g.restore();
  }
  const s = state.delivered;
  if (!s || !state.sweeping) return;
  const v = Math.hypot(s.vx, s.vy) || 1;
  const fx = s.vx / v, fy = s.vy / v, px = -fy, py = fx;
  const wiggle = Math.sin(state.time * 26) * 9;
  for (const side of [-1, 1]) {
    const bx = s.x + fx * 38 + px * (side * 25 + wiggle);
    const by = s.y + fy * 38 + py * (side * 25 + wiggle);
    // Shaft up to a sweeper glove dot.
    g.strokeStyle = '#5b3a1e'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx, by);
    g.lineTo(bx + px * side * 46 - fx * 16, by + py * side * 46 - fy * 16); g.stroke();
    g.fillStyle = TEAMS[s.team].main;
    g.beginPath(); g.arc(bx + px * side * 50 - fx * 18, by + py * side * 50 - fy * 18, 8, 0, 7); g.fill();
    // Brush head.
    g.save(); g.translate(bx, by); g.rotate(Math.atan2(fy, fx));
    g.fillStyle = '#f7c948'; roundRect(g, -6, -17, 12, 34, 4); g.fill();
    g.fillStyle = '#8a5a12';
    for (let i = -14; i <= 14; i += 5) g.fillRect(-6, i, 12, 2);
    g.restore();
  }
  // "SWEEP!" callout with heat.
  g.font = '800 21px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillStyle = 'rgba(10,40,70,0.85)';
  const label = `SWEEP! ${Math.round(state.sweepHeat * 100)}%`;
  const tw = g.measureText(label).width + 26;
  roundRect(g, s.x - 46 - tw / 2, s.y - 86, tw, 32, 9); g.fill();
  g.fillStyle = '#ffd94d'; g.fillText(label, s.x - 46, s.y - 63);
}

function drawAimGuide(g, state) {
  const { aim } = state;
  const start = { x: HACK_X + 14, y: CENTER_Y };
  const speed = speedForPower(aim.power);
  const pts = predictPath(start.x, start.y, aim.angle, speed, aim.spin);
  g.save();
  pts.forEach((p, i) => {
    if (i === 0) return;
    const t = i / pts.length;
    g.beginPath(); g.arc(p.x, p.y, 5.5 - t * 2.5, 0, 7);
    g.fillStyle = `rgba(215,38,61,${0.9 - t * 0.45})`; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.2; g.stroke();
  });
  // Ghost stone where it would finish.
  const end = pts[pts.length - 1];
  g.beginPath(); g.arc(end.x, end.y, STONE_R, 0, 7);
  g.strokeStyle = 'rgba(215,38,61,0.85)'; g.lineWidth = 2.5;
  g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]);
  // Delivery stone in the hack.
  drawStone(g, { team: 'red', x: start.x, y: start.y, angle: aim.spin * 0.7 });
  g.restore();
}

function panelBox(g, x, y, w, h) {
  g.fillStyle = 'rgba(13,32,54,0.92)';
  roundRect(g, x, y, w, h, 14); g.fill();
  g.strokeStyle = 'rgba(120,180,220,0.45)'; g.lineWidth = 1.5; g.stroke();
}

function drawPanel(g, state) {
  const x = 972, w = 272;
  panelBox(g, x, 36, w, 728);
  g.textAlign = 'left';
  g.fillStyle = '#ffffff';
  g.font = '800 27px system-ui, sans-serif';
  g.fillText('HOUSE OF', x + 22, 82);
  g.fillText('STONES', x + 22, 112);
  g.font = '600 13px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText('C U R L I N G', x + 23, 134);

  // End / Hammer / Score — always on screen.
  g.font = '700 15px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText('END', x + 22, 172);
  g.fillText('HAMMER', x + 130, 172);
  g.fillStyle = '#ffffff'; g.font = '800 30px system-ui, sans-serif';
  g.fillText(`${Math.min(state.end, state.endsTotal)} / ${state.endsTotal}`, x + 22, 206);
  const hammerTeam = TEAMS[state.hammer];
  g.fillStyle = hammerTeam.main;
  g.beginPath(); g.arc(x + 146, 196, 13, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#ffffff'; g.font = '800 21px system-ui, sans-serif';
  g.fillText(hammerTeam.name, x + 166, 204);
  g.font = '600 12px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText('last stone of the end', x + 130, 224);

  g.font = '700 15px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText('SCORE', x + 22, 262);
  for (const [i, team] of ['red', 'yellow'].entries()) {
    const y = 292 + i * 54;
    const t = TEAMS[team];
    g.fillStyle = t.main; roundRect(g, x + 22, y - 26, 10, 40, 4); g.fill();
    g.fillStyle = '#ffffff'; g.font = '800 22px system-ui, sans-serif';
    g.fillText(t.name, x + 44, y);
    g.font = '600 13px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
    g.fillText(t.skip, x + 44, y + 19);
    g.fillStyle = '#ffffff'; g.font = '800 38px system-ui, sans-serif';
    g.textAlign = 'right'; g.fillText(String(state.score[team]), x + w - 24, y + 8);
    g.textAlign = 'left';
    // Stones remaining as little handles.
    for (let sIdx = 0; sIdx < 8; sIdx++) {
      const sx = x + 140 + sIdx * 12, sy = y + 12;
      g.beginPath(); g.arc(sx, sy, 5.5, 0, 7);
      g.fillStyle = sIdx < state.stonesLeft[team] ? t.main : 'rgba(255,255,255,0.16)';
      g.fill();
    }
  }

  // Ends table.
  const ty = 428;
  g.font = '700 13px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText('ENDS', x + 22, ty);
  g.textAlign = 'center';
  for (let e = 0; e < state.endsTotal; e++) {
    const cx = x + 86 + e * 42;
    g.fillStyle = e + 1 === state.end ? '#ffd94d' : '#9fc6e2';
    g.fillText(String(e + 1), cx, ty);
    const rec = state.endScores[e];
    g.font = '800 17px system-ui, sans-serif'; g.fillStyle = '#ffffff';
    g.fillText(rec ? String(rec.red) : '–', cx, ty + 26);
    g.fillText(rec ? String(rec.yellow) : '–', cx, ty + 52);
    g.font = '700 13px system-ui, sans-serif';
  }
  g.textAlign = 'left'; g.fillStyle = TEAMS.red.light;
  g.fillText('RED', x + 22, ty + 26);
  g.fillStyle = TEAMS.yellow.light;
  g.fillText('YEL', x + 22, ty + 52);

  // Turn + commentary.
  const turn = TEAMS[state.turnTeam];
  g.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(g, x + 18, 512, w - 36, 86, 10); g.fill();
  g.fillStyle = turn.main;
  g.beginPath(); g.arc(x + 40, 540, 10, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.font = '800 17px system-ui, sans-serif';
  g.fillText(state.phase === 'aim' ? 'Your stone — aim!' :
    state.phase === 'ai' ? 'AI skip is thinking…' :
    state.phase === 'sliding' ? `${turn.name} stone sliding` :
    state.phase === 'endScore' ? 'End complete' :
    state.phase === 'matchEnd' ? 'Match complete' : '', x + 58, 546);
  g.font = '600 14.5px system-ui, sans-serif'; g.fillStyle = '#cfe6f5';
  wrapText(g, state.commentary, x + 34, 572, w - 64, 19, 2);

  // Weight meter + turn indicator.
  g.font = '700 13px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText('WEIGHT', x + 22, 632);
  g.fillText('TURN', x + 170, 632);
  const mw = w - 44;
  g.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(g, x + 22, 642, mw, 18, 8); g.fill();
  const p = state.phase === 'aim' ? state.aim.power : state.lastPower;
  const grad = g.createLinearGradient(x + 22, 0, x + 22 + mw, 0);
  grad.addColorStop(0, '#3fa7d6'); grad.addColorStop(0.55, '#f2b705'); grad.addColorStop(1, '#d7263d');
  g.fillStyle = grad;
  if (p > 0.01) { roundRect(g, x + 22, 642, Math.max(16, mw * p), 18, 8); g.fill(); }
  // Draw-weight marker.
  const drawP = 0.42;
  g.fillStyle = '#ffffff';
  g.fillRect(x + 22 + mw * drawP - 1, 638, 2.5, 26);
  g.font = '600 11px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText('draw', x + 22 + mw * drawP - 12, 678);
  g.fillText('takeout', x + w - 74, 678);
  // Curl arrow.
  const spin = state.aim.spin;
  g.font = '800 16px system-ui, sans-serif'; g.fillStyle = '#ffffff';
  const curlLabel = spin < -0.15 ? '↩ in-turn' : spin > 0.15 ? 'out-turn ↪' : '· straight ·';
  g.fillText(curlLabel, x + 170, 656);

  g.font = '600 12.5px system-ui, sans-serif'; g.fillStyle = '#7fa8c4';
  g.fillText(`Difficulty: ${DIFFICULTY[state.difficulty].label} (1/2/3)`, x + 22, 706);
  g.fillText(state.muted ? 'Sound off (M)' : 'Sound on (M)   Help (H)', x + 22, 728);
  g.fillText('Restart match (R)', x + 22, 750);
}

function wrapText(g, text, x, y, maxW, lineH, maxLines) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y + lines * lineH);
      lines++; line = word;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) g.fillText(line, x, y + lines * lineH);
}

function drawBanner(g, state) {
  if (state.phase !== 'endScore' && state.phase !== 'matchEnd') return;
  const r = state.lastResult;
  g.fillStyle = 'rgba(8,22,40,0.55)'; g.fillRect(0, 0, W, H);
  const bw = 560, bh = state.phase === 'matchEnd' ? 300 : 240;
  const bx = (952 - bw) / 2, by = (H - bh) / 2;
  panelBox(g, bx, by, bw, bh);
  g.textAlign = 'center';
  if (state.phase === 'endScore' && r) {
    g.fillStyle = '#9fc6e2'; g.font = '700 16px system-ui, sans-serif';
    g.fillText(`END ${state.end} COMPLETE`, bx + bw / 2, by + 48);
    g.fillStyle = '#ffffff'; g.font = '800 40px system-ui, sans-serif';
    g.fillText(r.points === 0 ? 'Blank end!' :
      `${TEAMS[r.team].name} scores ${r.points}`, bx + bw / 2, by + 102);
    g.font = '600 18px system-ui, sans-serif'; g.fillStyle = '#cfe6f5';
    g.fillText(r.points === 0 ? 'No score — hammer stays put.' :
      `Hammer passes to ${TEAMS[state.nextHammer].name}.`, bx + bw / 2, by + 142);
    g.font = '800 30px system-ui, sans-serif'; g.fillStyle = '#ffffff';
    g.fillText(`RED ${state.score.red}  —  ${state.score.yellow} YELLOW`, bx + bw / 2, by + 190);
    g.font = '600 15px system-ui, sans-serif'; g.fillStyle = '#ffd94d';
    g.fillText('Click or press Space for the next end', bx + bw / 2, by + bh - 26);
  } else {
    const winner = state.score.red === state.score.yellow ? null
      : state.score.red > state.score.yellow ? 'red' : 'yellow';
    g.fillStyle = '#9fc6e2'; g.font = '700 16px system-ui, sans-serif';
    g.fillText('MATCH COMPLETE', bx + bw / 2, by + 52);
    g.fillStyle = winner ? TEAMS[winner].light : '#ffffff';
    g.font = '800 46px system-ui, sans-serif';
    g.fillText(winner === 'red' ? 'You win the bonspiel!' :
      winner === 'yellow' ? 'AI skip takes it' : 'Honours even', bx + bw / 2, by + 116);
    g.fillStyle = '#ffffff'; g.font = '800 34px system-ui, sans-serif';
    g.fillText(`RED ${state.score.red}  —  ${state.score.yellow} YELLOW`, bx + bw / 2, by + 176);
    g.font = '600 17px system-ui, sans-serif'; g.fillStyle = '#cfe6f5';
    g.fillText('Four ends of draws, guards and takeouts.', bx + bw / 2, by + 216);
    g.font = '600 15px system-ui, sans-serif'; g.fillStyle = '#ffd94d';
    g.fillText('Click or press R to play again', bx + bw / 2, by + bh - 30);
  }
  g.textAlign = 'left';
}

function drawHelp(g, state) {
  if (!state.help) return;
  g.fillStyle = 'rgba(8,22,40,0.72)'; g.fillRect(0, 0, W, H);
  const bw = 620, bh = 470, bx = (952 - bw) / 2, by = (H - bh) / 2;
  panelBox(g, bx, by, bw, bh);
  g.textAlign = 'left';
  g.fillStyle = '#ffffff'; g.font = '800 30px system-ui, sans-serif';
  g.fillText('How to curl', bx + 36, by + 56);
  const rows = [
    ['Aim', 'Mouse, or ↑ / ↓ — dotted line previews the curl'],
    ['Turn', 'A / D or ← / → sets in-turn / out-turn'],
    ['Deliver', 'Hold Space or mouse to charge weight, release'],
    ['Sweep', 'Hold mouse or S while your stone slides'],
    ['Goal', 'Closest stone to the button scores the end'],
    ['Scoring', '1 point per stone nearer than their best'],
    ['Hammer', 'Last stone; passes to the team that did not score'],
    ['Rules', 'Stop short of the hog line untouched = removed'],
    ['', 'Through the back line or off the side = removed'],
    ['Keys', 'H help · M mute · R restart · 1/2/3 difficulty'],
  ];
  rows.forEach(([k, v], i) => {
    const y = by + 102 + i * 36;
    g.font = '800 16px system-ui, sans-serif'; g.fillStyle = '#ffd94d';
    g.fillText(k, bx + 36, y);
    g.font = '600 16px system-ui, sans-serif'; g.fillStyle = '#e6f2fa';
    g.fillText(v, bx + 150, y);
  });
  g.font = '600 14px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText('Press H or click to close', bx + 36, by + bh - 24);
}

export function draw(g, state) {
  if (!iceCanvas) makeIce();
  g.drawImage(iceCanvas, 0, 0);
  drawLines(g);
  // Title strip over the sheet.
  g.textAlign = 'left';
  g.fillStyle = '#ffffff'; g.font = '800 24px system-ui, sans-serif';
  g.fillText('HOUSE OF STONES', SHEET.x + 4, 46);
  g.font = '600 14px system-ui, sans-serif'; g.fillStyle = '#9fc6e2';
  g.fillText(`End ${Math.min(state.end, state.endsTotal)} of ${state.endsTotal} · Hammer: ${TEAMS[state.hammer].name} · Score RED ${state.score.red}–${state.score.yellow} YELLOW`, SHEET.x + 250, 46);

  drawBrush(g, state);
  // Counting stones glow during scoring; shot rock ringed while playing.
  const counting = new Set(state.phase === 'endScore' ? (state.lastResult?.counting ?? []) : []);
  const sorted = [...state.stones].sort((a, b) => distToTee(a) - distToTee(b));
  const shotRock = sorted[0] && distToTee(sorted[0]) < 200 ? sorted[0] : null;
  for (const s of state.stones) {
    drawStone(g, s, {
      ring: counting.has(s) ? '#ffd94d' : s === shotRock && state.phase !== 'endScore' ? 'rgba(255,217,77,0.9)' : null,
    });
  }
  if (state.phase === 'aim' && state.turnTeam === 'red') drawAimGuide(g, state);
  if (state.phase === 'ai') {
    drawStone(g, { team: 'yellow', x: HACK_X + 14, y: CENTER_Y, angle: Math.sin(state.time * 3) * 0.4 });
  }
  drawPanel(g, state);
  drawBanner(g, state);
  drawHelp(g, state);
  // Bottom hint bar.
  g.textAlign = 'center';
  g.font = '600 14.5px system-ui, sans-serif'; g.fillStyle = 'rgba(220,238,250,0.92)';
  const hint = state.phase === 'aim'
    ? 'Mouse aim · A/D turn · hold Space or mouse for weight, release to deliver'
    : state.phase === 'sliding' && state.turnTeam === 'red'
      ? 'Hold mouse or S to SWEEP — straighter and farther!'
      : 'Guards, draws, freezes and takeouts — closest to the button scores';
  g.fillText(hint, 494, H - 18);
  g.textAlign = 'left';
}
