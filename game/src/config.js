// House of Stones — sheet geometry and tuning constants.
// The sheet is drawn from above, delivery hack on the left, house on the
// right. All distances are canvas pixels; speeds are pixels per second.

export const W = 1280;
export const H = 800;

// Ice sheet bounds.
export const SHEET = { x: 36, y: 84, w: 916, h: 632 };
export const CENTER_Y = SHEET.y + SHEET.h / 2; // 400
export const HACK_X = 118;          // delivery point
export const HOG_X = 596;           // far hog line: stop short and you're out
export const BACK_X = 936;          // back line: through the house and out
export const TEE = { x: 788, y: CENTER_Y }; // centre of the house (the button)
export const HOUSE_R = [148, 98, 52, 20];   // 12ft, 8ft, 4ft, button radii
export const STONE_R = 16;

// Match shape.
export const STONES_PER_END = 8;
export const ENDS_IN_MATCH = 4;

export const TEAMS = {
  red:    { id: 'red',    name: 'RED',    skip: 'You',       main: '#d7263d', dark: '#8f1424', light: '#ff7a8a' },
  yellow: { id: 'yellow', name: 'YELLOW', skip: 'AI Skip',   main: '#f2b705', dark: '#9a7303', light: '#ffd94d' },
};
export const otherTeam = (t) => (t === 'red' ? 'yellow' : 'red');

// Physics tuning. Draw weight to the tee works out near power 0.42.
export const FRICTION = 58;         // px/s^2 deceleration on unswept ice
export const SWEEP_FRICTION = 0.62; // friction multiplier while sweeping
export const CURL_ACCEL = 26;       // lateral px/s^2 at full turn, slow stone
export const SWEEP_CURL = 0.35;     // curl multiplier while sweeping
export const RESTITUTION = 0.92;    // stone-on-stone bounciness
export const STOP_SPEED = 4;        // below this a stone is at rest
export const MIN_SPEED = 150;       // release speed at power 0 (hogs short)
export const MAX_SPEED = 460;       // release speed at power 1 (heavy takeout)

export const speedForPower = (p) => MIN_SPEED + (MAX_SPEED - MIN_SPEED) * p;
export const powerForSpeed = (v) => (v - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);

// Speed that friction alone would carry a stone `dist` pixels.
export const drawSpeed = (dist) => Math.sqrt(2 * FRICTION * dist);

export const DIFFICULTY = {
  1: { label: 'Club',     aiNoise: 0.055, aiAggression: 0.35 },
  2: { label: 'Bonspiel', aiNoise: 0.032, aiAggression: 0.6 },
  3: { label: 'Worlds',   aiNoise: 0.016, aiAggression: 0.85 },
};
