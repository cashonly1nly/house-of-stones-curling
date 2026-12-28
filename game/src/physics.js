// Stone physics: friction, curl from rotation, elastic collisions,
// out-of-play removal, aim prediction, and end scoring.
import {
  SHEET, HOG_X, BACK_X, TEE, STONE_R, FRICTION, SWEEP_FRICTION,
  CURL_ACCEL, SWEEP_CURL, RESTITUTION, STOP_SPEED,
} from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false,
           delivered: false, touched: false, trail: [] };
}

export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const distToTee = (s) => Math.hypot(s.x - TEE.x, s.y - TEE.y);

// Advance every moving stone by dt seconds. `sweeping` applies to the
// delivered stone only (the one the sweepers are working on).
export function stepPhysics(stones, delivered, sweeping, dt) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  let lastHit = null;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      const v = speedOf(s);
      if (v <= 0) continue;
      const swept = sweeping && s === delivered;
      // Curl: lateral acceleration, stronger as the stone slows (the
      // classic late break), perpendicular to travel, signed by spin.
      const curl = s.spin * CURL_ACCEL * (swept ? SWEEP_CURL : 1)
        * Math.max(0.15, 1 - v / 520);
      s.vx += (-s.vy / v) * curl * h;
      s.vy += (s.vx / v) * curl * h;
      // Friction opposes motion.
      const dec = FRICTION * (swept ? SWEEP_FRICTION : 1) * h;
      const nv = Math.max(0, speedOf(s) - dec);
      if (nv <= STOP_SPEED && dec >= speedOf(s) - STOP_SPEED) {
        s.vx = 0; s.vy = 0;
      } else {
        const k = nv / speedOf(s);
        s.vx *= k; s.vy *= k;
      }
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 1.6;
      s.moving = speedOf(s) > 0;
    }
    const hit = collide(stones);
    if (hit && (!lastHit || hit.strength > lastHit.strength)) lastHit = hit;
  }
  for (const s of stones) s.moving = speedOf(s) > 0;
  return lastHit; // strongest contact this step, for sound/commentary
}

// Equal-mass collisions: exchange the velocity component along the line
// of centres (scaled by restitution), separate overlapping stones.
export function collide(stones) {
  let hit = null;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const push = (min - d) / 2 + 0.01;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rvn < 0) {
        const impulse = -(1 + RESTITUTION) * rvn / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.touched = b.touched = true;
        // Struck stones pick up a little rotation from the contact.
        b.spin = clamp(b.spin + (a.vy * nx - a.vx * ny) * 0.001, -1, 1);
        hit = { a, b, strength: Math.min(1, -rvn / 260) };
      }
    }
  }
  return hit;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Remove stones that have left play. Returns [{stone, reason}].
// A delivered stone that stops short of the hog line without touching
// anything is hogged; anything past the back line or off the sheet sides
// is out. Stones knocked back across the hog line after contact stay.
export function pruneOutOfPlay(stones, delivered, allStopped) {
  const removed = [];
  for (let i = stones.length - 1; i >= 0; i--) {
    const s = stones[i];
    let reason = null;
    if (s.x - STONE_R > BACK_X) reason = 'through the house';
    else if (s.y - STONE_R < SHEET.y || s.y + STONE_R > SHEET.y + SHEET.h) reason = 'off the sheet';
    else if (allStopped && s === delivered && !s.touched && s.x + STONE_R < HOG_X) reason = 'hogged';
    if (reason) { removed.push({ stone: s, reason }); stones.splice(i, 1); }
  }
  return removed;
}

// Simulate a throw on a ghost copy for the aim guide. Returns path points
// and where the stone would finish if it touched nothing.
export function predictPath(x, y, angle, speed, spin) {
  const ghost = makeStone('red', x, y);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const pts = [{ x, y }];
  const h = 1 / 120;
  for (let t = 0; t < 14 && speedOf(ghost) > 0; t += h) {
    stepPhysics([ghost], ghost, false, h);
    if (pts.length === 0 || Math.hypot(ghost.x - pts[pts.length - 1].x, ghost.y - pts[pts.length - 1].y) > 26) {
      pts.push({ x: ghost.x, y: ghost.y });
    }
    if (ghost.x > BACK_X + 30) break;
  }
  pts.push({ x: ghost.x, y: ghost.y });
  return pts;
}

// End scoring: the team with the stone closest to the tee scores one per
// stone closer than the opponent's best. Only stones in the house count
// (touching the 12-foot ring or better). Returns {team, points, counting}.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => distToTee(s) <= 148 + STONE_R)
    .sort((a, b) => distToTee(a) - distToTee(b));
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Current shot rock (closest stone) and who is lying what, for commentary.
export function lying(stones) {
  const sorted = [...stones].sort((a, b) => distToTee(a) - distToTee(b));
  const shot = sorted[0] ?? null;
  return { shot, score: scoreEnd(stones) };
}
