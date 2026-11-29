// Ember vs Tide — shared constants and move frame data.
// One source of truth: the engine, the renderer and the HUD all read from here,
// so the numbers in the README frame-data table can never drift from the game.
export const CANVAS_W = 1280;
export const CANVAS_H = 480;
export const GROUND_Y = 408;
export const STAGE_LEFT = 60;
export const STAGE_RIGHT = CANVAS_W - 60;
export const GRAVITY = 0.9;
export const WALK_SPEED = 3.4;
export const JUMP_SPEED = -14.5;
export const ROUND_TIME = 60;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const ROUNDS_TO_WIN = 2;
export const BLOCK_CHIP = 1; // damage a blocked hit still deals

// A move is: startup frames before the hit lands, active frames while the
// hitbox is out, recovery frames before you can act again, damage, reach in
// pixels from the attacker's front, and how far the victim is knocked back.
export const MOVES = {
  jab: { name: 'Ember Jab / Tide Jab', startup: 6, active: 3, recovery: 8, damage: 5, range: 72, knockback: 4, hitstop: 4, meterGain: 8 },
  kick: { name: 'Cinder Kick / Surge Kick', startup: 10, active: 4, recovery: 14, damage: 9, range: 98, knockback: 9, hitstop: 6, meterGain: 12 },
  special: { name: 'Cinder Rush / Tide Breaker', startup: 14, active: 6, recovery: 22, damage: 16, range: 168, knockback: 16, hitstop: 8, meterGain: 0 },
};

export const CHARACTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: '余烬 · Cinder Brawler',
    body: '#ff7a2f',
    dark: '#c33d0e',
    light: '#ffb347',
    hair: '#ffcf3d',
    accent: '#ff3d2e',
    walkSpeed: 3.6,
    jumpSpeed: -14.5,
    height: 148,
    width: 56,
    specialName: 'Cinder Rush',
    specialNote: 'dash punch, 168px reach',
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    title: '浪潮 · Surge Grappler',
    body: '#2fa8ff',
    dark: '#0e5ec3',
    light: '#7fd4ff',
    hair: '#b8f1ff',
    accent: '#2effc4',
    walkSpeed: 3.2,
    jumpSpeed: -15.5,
    height: 158,
    width: 64,
    specialName: 'Tide Breaker',
    specialNote: 'wave slash, 168px reach',
  },
};

// Deterministic RNG (mulberry32) so scripted screenshots and the probe
// reproduce the exact same match from the same seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
