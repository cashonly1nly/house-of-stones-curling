// House of Stones — match state machine.
// Four ends, eight stones each, alternating throws, hammer throws last
// and passes to the team that did not score (blank end: hammer stays).
import {
  W, H, HACK_X, CENTER_Y, TEE, STONES_PER_END, ENDS_IN_MATCH,
  TEAMS, otherTeam, speedForPower, powerForSpeed,
} from './config.js';
import {
  makeStone, stepPhysics, pruneOutOfPlay, scoreEnd, lying, clamp, speedOf,
} from './physics.js';
import { chooseShot } from './ai.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { sfx, setMuted, isMuted, startRumble, stopRumble } from './sound.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  stones: [], end: 1, endsTotal: ENDS_IN_MATCH, hammer: 'red',
  nextHammer: 'red', turnTeam: 'yellow',
  stonesLeft: { red: STONES_PER_END, yellow: STONES_PER_END },
  score: { red: 0, yellow: 0 }, endScores: [],
  phase: 'aim', aim: { angle: 0, spin: 0.6, power: 0.42, charging: false, dir: 1 },
  delivered: null, sweeping: false, sweepHeat: 0, brushTrail: [],
  commentary: 'Welcome to the sheet. You have hammer — draw one to the button!',
  difficulty: 2, muted: false, help: false, time: 0, lastPower: 0,
  lastResult: null, aiTimer: 0, aiSweep: false, sweepTick: 0,
};
let queue = [];
let throwIndex = 0;
let mouseHeld = false;
let heldKeys = new Set();

function buildQueue() {
  queue = [];
  const first = otherTeam(state.hammer);
  for (let i = 0; i < STONES_PER_END; i++) queue.push(first, state.hammer);
  throwIndex = 0;
}

function startEnd() {
  state.stones = [];
  state.delivered = null;
  state.brushTrail = [];
  state.sweeping = false;
  state.sweepHeat = 0;
  state.stonesLeft = { red: STONES_PER_END, yellow: STONES_PER_END };
  buildQueue();
  nextTurn();
}

function startMatch() {
  state.end = 1;
  state.endsTotal = ENDS_IN_MATCH;
  state.hammer = 'red';
  state.score = { red: 0, yellow: 0 };
  state.endScores = [];
  state.lastResult = null;
  state.commentary = 'New match! You hold hammer in the first end.';
  startEnd();
}

function nextTurn() {
  if (throwIndex >= queue.length) { finishEnd(); return; }
  state.turnTeam = queue[throwIndex];
  state.delivered = null;
  state.sweeping = false;
  state.sweepHeat = 0;
  if (state.turnTeam === 'red') {
    state.phase = 'aim';
    state.aim.power = 0.42;
    state.aim.charging = false;
  } else {
    state.phase = 'ai';
    state.aiTimer = 1.0;
  }
}

function deliver(team, angle, speed, spin) {
  const stone = makeStone(team, HACK_X + 14, CENTER_Y);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.delivered = true;
  stone.moving = true;
  state.stones.push(stone);
  state.delivered = stone;
  state.brushTrail = [];
  state.stonesLeft[team] = Math.max(0, state.stonesLeft[team] - 1);
  state.lastPower = clamp(powerForSpeed(speed), 0, 1);
  state.phase = 'sliding';
  state.aiSweep = team === 'yellow' && Math.random() < 0.65;
  sfx.release();
  startRumble();
}

function finishThrow() {
  stopRumble();
  state.sweeping = false;
  const removed = pruneOutOfPlay(state.stones, state.delivered, true);
  for (const { stone, reason } of removed) {
    if (reason === 'hogged') {
      sfx.hogged();
      state.commentary = `${TEAMS[stone.team].name} stone hogged — not enough weight!`;
    } else {
      state.commentary = `${TEAMS[stone.team].name} stone ${reason} — removed.`;
    }
  }
  if (removed.length === 0) {
    const { shot, score } = lying(state.stones);
    if (shot && Math.hypot(shot.x - TEE.x, shot.y - TEE.y) < 34) {
      state.commentary = `Right on the button! ${TEAMS[shot.team].name} lying ${Math.max(score.points, 1)}.`;
    } else if (score.points > 0) {
      state.commentary = `${TEAMS[score.team].name} lying ${score.points}. ` +
        `${state.stonesLeft.red + state.stonesLeft.yellow} stones to come.`;
    } else {
      state.commentary = 'House is open — first one in takes control.';
    }
  }
  throwIndex++;
  nextTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastResult = result;
  if (result.team) state.score[result.team] += result.points;
  state.endScores[state.end - 1] = {
    red: result.team === 'red' ? result.points : 0,
    yellow: result.team === 'yellow' ? result.points : 0,
  };
  // Hammer passes to the team that did not score; blank end keeps it.
  state.nextHammer = result.team ? otherTeam(result.team) : state.hammer;
  if (result.points > 0) sfx.score(result.points);
  const matchOver = state.end >= state.endsTotal && state.score.red !== state.score.yellow;
  if (state.end >= state.endsTotal && !matchOver) state.endsTotal++; // extra end
  state.phase = matchOver ? 'matchEnd' : 'endScore';
  state.commentary = result.points === 0
    ? 'Blank end. Hammer stays where it is.'
    : `${TEAMS[result.team].name} takes ${result.points} in end ${state.end}.`;
}

function advance() {
  if (state.phase === 'endScore') {
    state.end++;
    state.hammer = state.nextHammer;
    state.commentary = `End ${state.end}. ${TEAMS[state.hammer].name} has hammer.`;
    sfx.ui();
    startEnd();
  } else if (state.phase === 'matchEnd') {
    sfx.ui();
    startMatch();
  }
}

// ---- Input intents -------------------------------------------------------
function press() {
  if (state.help) { state.help = false; return; }
  mouseHeld = true;
  if (state.phase === 'aim' && state.turnTeam === 'red' && !state.aim.charging) {
    state.aim.charging = true;
    state.aim.power = 0.16;
    state.aim.dir = 1;
  } else if (state.phase === 'endScore' || state.phase === 'matchEnd') {
    advance();
  }
}

function release() {
  // Releasing either input delivers; the other input's later release is
  // a no-op because charging is already false.
  mouseHeld = false;
  if (state.phase === 'aim' && state.aim.charging) {
    state.aim.charging = false;
    deliver('red', state.aim.angle, speedForPower(state.aim.power), state.aim.spin);
  }
}

attachInput(canvas, {
  onAim(p) {
    if (state.phase !== 'aim') return;
    // Aim line from the hack toward the pointer, clamped to the sheet.
    const a = Math.atan2(p.y - CENTER_Y, Math.max(p.x, HACK_X + 60) - HACK_X);
    state.aim.angle = clamp(a, -0.16, 0.16);
  },
  onPress: press,
  onRelease: release,
  onKeyDown(key, held) {
    heldKeys = held;
    if (key === 'h') state.help = !state.help;
    else if (key === 'm') { state.muted = !isMuted(); setMuted(state.muted); }
    else if (key === 'r') startMatch();
    else if (key === '1' || key === '2' || key === '3') {
      state.difficulty = Number(key);
      state.commentary = `Difficulty set — good curling!`;
      sfx.ui();
    } else if (key === ' ') {
      if (state.phase === 'endScore' || state.phase === 'matchEnd') advance();
      else press();
    } else if (key === 's' && state.phase === 'sliding') {
      state.sweepHeat = Math.min(1, state.sweepHeat + 0.25); // mashing helps
    }
  },
  onKeyUp(key, held) {
    heldKeys = held;
    if (key === ' ') release();
  },
  onBlur() { mouseHeld = false; },
});

// ---- Screenshot presets (deterministic staged scenes) --------------------
function place(team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  s.touched = true;
  state.stones.push(s);
  return s;
}

function stageShot(name) {
  state.help = false;
  if (name === 'cover') {
    state.end = 2; state.hammer = 'yellow'; state.turnTeam = 'red';
    state.score = { red: 2, yellow: 1 };
    state.endScores = [{ red: 2, yellow: 0 }];
    state.stonesLeft = { red: 3, yellow: 4 };
    state.phase = 'sliding';
    place('yellow', 796, 392, 0.9);
    place('red', 758, 360, 2.1);
    place('yellow', 742, 428, -0.6);
    place('red', 824, 452, 1.4);
    place('yellow', 852, 352, 2.8);
    place('red', 700, 470, 0.2);
    place('yellow', 884, 448, -1.2);
    place('red', 648, 330, 1.9);   // guard
    place('yellow', 668, 552, 0.5); // guard
    const stone = place('red', 598, 482, 0.8);
    stone.vx = 168; stone.vy = -34; stone.spin = 0.7; stone.delivered = true;
    state.delivered = stone;
    state.sweeping = true;
    state.sweepHeat = 0.84;
    state.lastPower = 0.44;
    state.brushTrail = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      state.brushTrail.push({
        x: 150 + t * 442,
        y: CENTER_Y + Math.sin(t * 2.4) * 22 + t * t * 82,
      });
    }
    state.commentary = 'Sweep! Red draw curling around the guard to the button.';
  } else if (name === 'aim') {
    state.end = 1; state.hammer = 'red'; state.turnTeam = 'red';
    state.score = { red: 0, yellow: 0 };
    state.stonesLeft = { red: 6, yellow: 5 };
    state.phase = 'aim';
    place('yellow', 800, 388, 1.1);
    place('red', 756, 446, 2.4);
    place('yellow', 716, 342, -0.8);
    place('red', 656, 386, 0.3);
    state.aim.angle = -0.045;
    state.aim.spin = 0.7;
    state.aim.power = 0.46;
    state.commentary = 'Aim the draw around the guard — out-turn will curl it in.';
  } else if (name === 'score') {
    state.end = 3; state.hammer = 'red'; state.nextHammer = 'yellow';
    state.turnTeam = 'red';
    state.score = { red: 4, yellow: 2 };
    state.endScores = [{ red: 2, yellow: 0 }, { red: 0, yellow: 2 }, { red: 2, yellow: 0 }];
    state.stonesLeft = { red: 0, yellow: 0 };
    place('red', 782, 394, 0.7);
    place('red', 816, 430, 2.2);
    place('yellow', 742, 350, -0.4);
    place('yellow', 862, 408, 1.6);
    place('red', 700, 452, 2.9);
    place('yellow', 656, 330, 0.1);
    state.lastResult = scoreEnd(state.stones);
    state.phase = 'endScore';
    state.commentary = 'Red takes two in the third end.';
    state.brushTrail = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      state.brushTrail.push({ x: 170 + t * 590, y: CENTER_Y - Math.sin(t * 2) * 20 - t * 6 });
    }
  } else if (name === 'end') {
    state.end = 4; state.hammer = 'yellow'; state.turnTeam = 'red';
    state.score = { red: 5, yellow: 2 };
    state.endScores = [
      { red: 2, yellow: 0 }, { red: 0, yellow: 2 },
      { red: 2, yellow: 0 }, { red: 1, yellow: 0 },
    ];
    state.stonesLeft = { red: 0, yellow: 0 };
    place('red', 790, 398, 0.5);
    place('yellow', 748, 438, 1.8);
    place('red', 838, 362, 2.6);
    place('yellow', 690, 366, -0.9);
    place('red', 664, 452, 1.2);
    state.lastResult = scoreEnd(state.stones);
    state.phase = 'matchEnd';
    state.commentary = 'Red wins the bonspiel, five stones to two.';
  }
}

// ---- Main loop -----------------------------------------------------------
let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  // Screenshot presets freeze the clock so brush pose is deterministic.
  state.time = shotMode ? 0.35 : state.time + dt;

  if (!shotMode) {
    // Held-key aiming adjustments.
    if (state.phase === 'aim') {
      if (heldKeys.has('arrowup') || heldKeys.has('w')) state.aim.angle -= 0.12 * dt;
      if (heldKeys.has('arrowdown')) state.aim.angle += 0.12 * dt;
      if (heldKeys.has('a') || heldKeys.has('arrowleft')) state.aim.spin -= 1.6 * dt;
      if (heldKeys.has('d') || heldKeys.has('arrowright')) state.aim.spin += 1.6 * dt;
      state.aim.angle = clamp(state.aim.angle, -0.16, 0.16);
      state.aim.spin = clamp(state.aim.spin, -1, 1);
      if (state.aim.charging) {
        state.aim.power += state.aim.dir * dt * 0.85;
        if (state.aim.power >= 1) { state.aim.power = 1; state.aim.dir = -1; }
        if (state.aim.power <= 0.1) { state.aim.power = 0.1; state.aim.dir = 1; }
      }
    }

    if (state.phase === 'ai') {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) {
        const shot = chooseShot({
          stones: state.stones, team: 'yellow',
          stonesLeft: state.stonesLeft.yellow, end: state.end, hammer: state.hammer,
        }, state.difficulty);
        state.commentary = `AI skip: ${shot.label}`;
        deliver('yellow', shot.angle, shot.speed, shot.spin);
      }
    }

    if (state.phase === 'sliding') {
      const wantSweep = state.turnTeam === 'red'
        ? (mouseHeld || heldKeys.has('s'))
        : (state.aiSweep && state.delivered && speedOf(state.delivered) < 210);
      state.sweeping = Boolean(wantSweep && state.delivered && speedOf(state.delivered) > 0);
      state.sweepHeat = clamp(state.sweepHeat + (state.sweeping ? dt * 1.6 : -dt * 1.1), 0, 1);
      if (state.sweeping && state.delivered) {
        state.brushTrail.push({ x: state.delivered.x, y: state.delivered.y });
        if (state.brushTrail.length > 220) state.brushTrail.shift();
        state.sweepTick -= dt;
        if (state.sweepTick <= 0) { sfx.sweepTick(); state.sweepTick = 0.16; }
      }
      const hit = stepPhysics(state.stones, state.delivered, state.sweeping, dt);
      if (hit) {
        sfx.clack(hit.strength);
        if (hit.strength > 0.55) state.commentary = 'Big takeout contact!';
      }
      pruneOutOfPlay(state.stones, state.delivered, false);
      if (state.stones.every((s) => speedOf(s) === 0)) finishThrow();
    }
  }

  draw(g, state);
  requestAnimationFrame(frame);
}

if (shotMode) stageShot(shotMode);
else startMatch();
draw(g, state);
requestAnimationFrame(frame);
