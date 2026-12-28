// The yellow skip: reads the house, picks a shot (draw, guard, freeze or
// takeout), then solves aim/weight/turn by simulating ghost stones, with
// human-ish noise scaled by difficulty.
import { HACK_X, CENTER_Y, TEE, HOG_X, FRICTION, DIFFICULTY } from './config.js';
import { predictPath, distToTee, scoreEnd, clamp } from './physics.js';

const START = { x: HACK_X + 14, y: CENTER_Y };

// Find angle+spin that lands a ghost stone nearest (tx, ty) at `speed`,
// searching a small fan of lines for both turns.
function solve(tx, ty, speed) {
  let best = null;
  const base = Math.atan2(ty - START.y, tx - START.x);
  for (const spin of [-0.75, -0.45, 0.45, 0.75]) {
    for (let off = -0.09; off <= 0.09; off += 0.006) {
      const pts = predictPath(START.x, START.y, base + off, speed, spin);
      const end = pts[pts.length - 1];
      const err = Math.hypot(end.x - tx, end.y - ty);
      if (!best || err < best.err) best = { angle: base + off, spin, err };
    }
  }
  return best;
}

function drawShot(tx, ty, extra = 0) {
  const dist = Math.hypot(tx - START.x, ty - START.y);
  const speed = Math.sqrt(2 * FRICTION * (dist + extra));
  return { ...solve(tx, ty, speed), speed };
}

function takeoutShot(target) {
  const dist = Math.hypot(target.x - START.x, target.y - START.y);
  // Arrive with enough pace to clear the stone out of the house.
  const arrive = 205;
  const speed = Math.sqrt(arrive * arrive + 2 * FRICTION * dist);
  // Aim a hair to the side the curl will carry it back from.
  const solved = solve(target.x, target.y, speed);
  return { ...solved, speed };
}

// state: {stones, team, stonesLeft (including this one), end, hammer}
export function chooseShot(state, difficulty, rand = Math.random) {
  const me = state.team;
  const opp = me === 'red' ? 'yellow' : 'red';
  const diff = DIFFICULTY[difficulty] ?? DIFFICULTY[2];
  const { team: lyingTeam, points } = scoreEnd(state.stones);
  const sorted = [...state.stones].sort((a, b) => distToTee(a) - distToTee(b));
  const shotRock = sorted.find((s) => distToTee(s) < 190) ?? null;
  const oppShot = shotRock && shotRock.team === opp ? shotRock : null;
  const myShot = shotRock && shotRock.team === me ? shotRock : null;
  const lastStone = state.stonesLeft === 1;
  const hasHammer = state.hammer === me;

  let shot, label;
  if (oppShot && points >= 2 && rand() < diff.aiAggression + 0.25) {
    shot = takeoutShot(oppShot);
    label = 'Takeout on the shot rock!';
  } else if (oppShot && (lastStone || state.stonesLeft <= 3) && rand() < diff.aiAggression) {
    shot = takeoutShot(oppShot);
    label = lastStone && hasHammer ? 'Hammer takeout!' : 'Cleaning house!';
  } else if (myShot && state.stonesLeft >= 4 && rand() < 0.55) {
    // Protect shot rock with a centre guard.
    const gy = CENTER_Y + clamp(myShot.y - CENTER_Y, -60, 60) * 0.7;
    shot = drawShot(HOG_X + 78, gy);
    label = 'Guard up in front.';
  } else if (oppShot && rand() < 0.4) {
    // Freeze onto the opponent's stone.
    shot = drawShot(oppShot.x - 36, oppShot.y, 6);
    label = 'Freezing on shot rock.';
  } else if (state.stones.length < 3 && !hasHammer && rand() < 0.5) {
    const side = rand() < 0.5 ? -1 : 1;
    shot = drawShot(HOG_X + 92, CENTER_Y + side * 46);
    label = 'Corner guard to open.';
  } else {
    // Draw: to the button if empty, else to the open side of the house.
    const occupied = sorted.filter((s) => distToTee(s) < 150);
    const side = occupied.some((s) => s.y < CENTER_Y) ? 1 : -1;
    const tx = TEE.x + (occupied.length ? 18 : 0);
    const ty = TEE.y + (occupied.length ? side * 62 : 0);
    shot = drawShot(tx, ty, lastStone && hasHammer ? 4 : 0);
    label = occupied.length ? 'Draw to the open side.' : 'Draw to the button!';
  }

  // Human hands: small errors in line and weight.
  const n = diff.aiNoise;
  return {
    angle: shot.angle + (rand() * 2 - 1) * n * 0.14,
    speed: shot.speed * (1 + (rand() * 2 - 1) * n),
    spin: clamp(shot.spin + (rand() * 2 - 1) * n * 1.4, -1, 1),
    label,
  };
}
