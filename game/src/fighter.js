// Ember vs Tide — one fighter: physics, state machine, attacks.
// Pure logic: no canvas, no DOM, no audio in here, so the headless probe
// (tools/probe.mjs) can import it in Node and test real hit resolution.
import { MOVES, GROUND_Y, STAGE_LEFT, STAGE_RIGHT, GRAVITY, MAX_HP, MAX_METER, SPECIAL_COST, BLOCK_CHIP, clamp } from './config.js';

export const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', ATTACK: 'attack',
  BLOCK: 'block', HIT: 'hit', KO: 'ko', WIN: 'win',
};

export class Fighter {
  constructor(charDef, x, facing) {
    this.def = charDef;
    this.name = charDef.name;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 = faces right, -1 = faces left
    this.hp = MAX_HP;
    this.meter = 0;
    this.roundsWon = 0;
    this.state = STATE.IDLE;
    this.stateFrame = 0;
    this.move = null; // active MOVES key
    this.moveFrame = 0;
    this.hasHitThisSwing = false;
    this.blocking = false;
    this.onGround = true;
    this.walkCycle = 0;
    this.hitFlash = 0;
    this.attackLunge = 0; // 0..1, how far the striking limb is extended
  }

  get width() { return this.def.width; }
  get height() { return this.def.height; }
  get alive() { return this.hp > 0; }
  get busy() { return this.state === STATE.ATTACK || this.state === STATE.HIT || this.state === STATE.KO; }

  frontX() { return this.x + this.facing * (this.width / 2); }

  // Intent from input or AI: { left, right, jump, block, jab, kick, special }
  applyIntent(intent, opponent) {
    if (!this.alive || this.state === STATE.KO || this.state === STATE.WIN) return;
    if (this.busy) return;
    // Face the opponent every frame you are free to act.
    this.facing = opponent.x >= this.x ? 1 : -1;
    const toward = this.facing;
    const away = -this.facing;
    this.blocking = !!intent.block && this.onGround;
    if (this.blocking) { this.state = STATE.BLOCK; this.vx = 0; return; }
    if (intent.jump && this.onGround) {
      this.vy = this.def.jumpSpeed;
      this.onGround = false;
      this.state = STATE.JUMP;
      return 'jump';
    }
    if (intent.special && this.meter >= SPECIAL_COST) {
      this.startMove('special');
      this.meter -= SPECIAL_COST;
      return 'special';
    }
    if (intent.kick) { this.startMove('kick'); return 'kick'; }
    if (intent.jab) { this.startMove('jab'); return 'jab'; }
    let dir = 0;
    if (intent.left) dir -= 1;
    if (intent.right) dir += 1;
    if (dir !== 0 && this.onGround) {
      this.vx = dir * this.def.walkSpeed;
      this.state = STATE.WALK;
      this.walkCycle += 0.25;
    } else {
      this.vx = 0;
      if (this.onGround) this.state = STATE.IDLE;
    }
  }

  startMove(key) {
    this.move = key;
    this.moveFrame = 0;
    this.hasHitThisSwing = false;
    this.state = STATE.ATTACK;
    this.stateFrame = 0;
    this.vx = 0;
  }

  // Advance one 60fps tick. Returns 'landed' when a jump touches down.
  tick() {
    this.stateFrame++;
    if (this.hitFlash > 0) this.hitFlash--;
    if (this.state === STATE.ATTACK && this.move) {
      const m = MOVES[this.move];
      this.moveFrame++;
      const total = m.startup + m.active + m.recovery;
      // Limb extension peaks through the active frames.
      if (this.moveFrame <= m.startup) this.attackLunge = this.moveFrame / m.startup;
      else if (this.moveFrame <= m.startup + m.active) this.attackLunge = 1;
      else this.attackLunge = Math.max(0, 1 - (this.moveFrame - m.startup - m.active) / m.recovery);
      if (this.moveFrame >= total) {
        this.move = null;
        this.attackLunge = 0;
        this.state = STATE.IDLE;
        this.stateFrame = 0;
      }
    }
    if (this.state === STATE.HIT && this.stateFrame >= 12) {
      this.state = STATE.IDLE;
      this.stateFrame = 0;
    }
    if (!this.onGround) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === STATE.JUMP) { this.state = STATE.IDLE; this.stateFrame = 0; }
        return 'landed';
      }
    }
    this.x += this.vx;
    this.x = clamp(this.x, STAGE_LEFT + this.width / 2, STAGE_RIGHT - this.width / 2);
    return null;
  }

  // Is the striking limb out right now, and how far does it reach?
  attackReach() {
    if (this.state !== STATE.ATTACK || !this.move) return 0;
    const m = MOVES[this.move];
    if (this.moveFrame > m.startup && this.moveFrame <= m.startup + m.active) return m.range;
    return 0;
  }

  // Take a hit. Returns the damage actually dealt (0 when blocked = chip 1).
  takeHit(moveKey, attacker) {
    const m = MOVES[moveKey];
    if (this.state === STATE.KO) return 0;
    if (this.blocking && this.onGround) {
      this.hp = Math.max(0, this.hp - BLOCK_CHIP);
      this.meter = Math.min(MAX_METER, this.meter + 4);
      this.x += attacker.facing * 3; // small pushback on block
      this.x = clamp(this.x, STAGE_LEFT + this.width / 2, STAGE_RIGHT - this.width / 2);
      return BLOCK_CHIP; // chip damage
    }
    this.hp = Math.max(0, this.hp - m.damage);
    this.meter = Math.min(MAX_METER, this.meter + 6);
    this.hitFlash = 6;
    this.x += attacker.facing * m.knockback;
    this.x = clamp(this.x, STAGE_LEFT + this.width / 2, STAGE_RIGHT - this.width / 2);
    if (this.hp <= 0) {
      this.state = STATE.KO;
      this.stateFrame = 0;
      this.move = null;
    } else {
      this.state = STATE.HIT;
      this.stateFrame = 0;
      this.move = null;
      this.attackLunge = 0;
    }
    return m.damage;
  }

  gainMeter(n) { this.meter = Math.min(MAX_METER, this.meter + n); }

  resetForRound(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0; this.vy = 0;
    this.facing = facing;
    this.hp = MAX_HP;
    this.meter = Math.min(this.meter, MAX_METER);
    this.state = STATE.IDLE;
    this.stateFrame = 0;
    this.move = null;
    this.moveFrame = 0;
    this.hasHitThisSwing = false;
    this.blocking = false;
    this.onGround = true;
    this.hitFlash = 0;
    this.attackLunge = 0;
  }
}
