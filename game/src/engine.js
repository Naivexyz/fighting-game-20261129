// Ember vs Tide — match engine: rounds, timer, hit resolution, hitstop,
// the simple CPU opponent, and the event list the renderer draws (sparks,
// floating damage numbers, announcements).
import { Fighter, STATE } from './fighter.js';
import { CHARACTERS, MOVES, ROUND_TIME, ROUNDS_TO_WIN, STAGE_LEFT, STAGE_RIGHT, clamp, makeRng } from './config.js';

export const PHASE = {
  MENU: 'menu', INTRO: 'intro', FIGHT: 'fight', ROUND_END: 'round_end', MATCH_END: 'match_end',
};

export class Match {
  constructor(seed = 7) {
    this.rng = makeRng(seed);
    this.seed = seed;
    this.p1 = new Fighter(CHARACTERS.ember, 420, 1);
    this.p2 = new Fighter(CHARACTERS.tide, 860, -1);
    this.phase = PHASE.MENU;
    this.phaseFrame = 0;
    this.round = 1;
    this.timer = ROUND_TIME;
    this.timerFrame = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.sparks = []; // {x, y, life, maxLife, kind}
    this.floaters = []; // {x, y, text, life, color}
    this.announce = '';
    this.announceSub = '';
    this.vsCpu = false;
    this.winner = null;
    this.stats = { hitsLanded: 0, blocks: 0, specials: 0, roundsPlayed: 0 };
  }

  startMatch(vsCpu) {
    this.vsCpu = vsCpu;
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.winner = null;
    this.startRound();
  }

  startRound() {
    this.p1.resetForRound(420, 1);
    this.p2.resetForRound(860, -1);
    this.timer = ROUND_TIME;
    this.timerFrame = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.sparks = [];
    this.floaters = [];
    this.phase = PHASE.INTRO;
    this.phaseFrame = 0;
    this.announce = `ROUND ${this.round}`;
    this.announceSub = this.round === 1 ? 'first to 2 rounds wins' : '';
    this.stats.roundsPlayed++;
  }

  // One 60fps tick. intents: { p1, p2 } each like Fighter.applyIntent input.
  // sound: optional sound bank (null in headless probe). Returns events fired.
  tick(intentP1, intentP2, sound) {
    const events = [];
    this.phaseFrame++;
    if (this.phase === PHASE.INTRO) {
      if (this.phaseFrame === 1 && sound) sound.roundBell();
      if (this.phaseFrame > 70) {
        this.phase = PHASE.FIGHT;
        this.phaseFrame = 0;
        this.announce = 'FIGHT!';
        this.announceSub = '';
      }
      return events;
    }
    if (this.phase === PHASE.ROUND_END || this.phase === PHASE.MATCH_END) {
      if (this.phaseFrame > 150) {
        if (this.phase === PHASE.MATCH_END) { this.phase = PHASE.MENU; this.phaseFrame = 0; }
        else { this.round++; this.startRound(); }
      }
      this.p1.tick(); this.p2.tick();
      this.updateFx();
      return events;
    }
    if (this.phase !== PHASE.FIGHT) return events;

    // Hitstop freezes both fighters for a few frames after a clean hit.
    if (this.hitstop > 0) { this.hitstop--; this.updateFx(); return events; }

    // Timer ticks once a second.
    this.timerFrame++;
    if (this.timerFrame >= 60) { this.timerFrame = 0; this.timer--; }
    if (this.timer <= 0) { this.endRoundByTime(events, sound); return events; }

    const s1 = this.p1.applyIntent(intentP1, this.p2);
    const s2 = this.p2.applyIntent(intentP2, this.p1);
    if (s1 === 'jump' && sound) sound.jump();
    if (s2 === 'jump' && sound) sound.jump();
    this.p1.tick();
    this.p2.tick();
    this.resolveHits(this.p1, this.p2, events, sound);
    this.resolveHits(this.p2, this.p1, events, sound);
    this.separateBodies();
    if (this.p1.state === STATE.KO || this.p2.state === STATE.KO) {
      this.endRoundByKo(events, sound);
    }
    this.updateFx();
    return events;
  }

  resolveHits(attacker, defender, events, sound) {
    const reach = attacker.attackReach();
    if (reach === 0 || attacker.hasHitThisSwing) return;
    const gap = Math.abs(defender.x - attacker.x) - (attacker.width / 2 + defender.width / 2);
    const verticalOk = Math.abs(defender.y - attacker.y) < 90;
    // The strike connects when the gap between the bodies is inside the
    // move's reach, measured from the attacker's front.
    if (gap <= reach && verticalOk) {
      const hitX = attacker.frontX() + attacker.facing * (reach * 0.6);
      const wasBlocking = defender.blocking && defender.onGround;
      const dmg = defender.takeHit(attacker.move, attacker);
      attacker.hasHitThisSwing = true;
      attacker.gainMeter(MOVES[attacker.move].meterGain);
      this.stats.hitsLanded++;
      if (wasBlocking) this.stats.blocks++;
      if (attacker.move === 'special') this.stats.specials++;
      this.hitstop = MOVES[attacker.move].hitstop;
      this.shake = attacker.move === 'special' ? 7 : 4;
      this.sparks.push({ x: hitX, y: defender.y - defender.height * 0.55, life: 14, maxLife: 14, kind: wasBlocking ? 'block' : attacker.move });
      this.floaters.push({ x: hitX, y: defender.y - defender.height - 12, text: wasBlocking ? 'BLOCK' : `-${dmg}`, life: 30, color: wasBlocking ? '#9fd8ff' : '#ffffff' });
      events.push({ type: wasBlocking ? 'block' : 'hit', move: attacker.move, damage: dmg });
      if (sound) {
        if (wasBlocking) sound.block();
        else if (attacker.move === 'special') sound.special();
        else if (attacker.move === 'kick') sound.kick();
        else sound.jab();
      }
    }
  }

  // Fighters never overlap: push them apart so both stay readable.
  separateBodies() {
    const minGap = (this.p1.width + this.p2.width) / 2 + 4;
    const gap = this.p2.x - this.p1.x;
    if (Math.abs(gap) < minGap) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      this.p1.x = clamp(this.p1.x - push * dir, STAGE_LEFT + 30, STAGE_RIGHT - 30);
      this.p2.x = clamp(this.p2.x + push * dir, STAGE_LEFT + 30, STAGE_RIGHT - 30);
    }
  }

  endRoundByKo(events, sound) {
    const winner = this.p1.state === STATE.KO ? this.p2 : this.p1;
    const loser = winner === this.p1 ? this.p2 : this.p1;
    winner.roundsWon++;
    winner.state = STATE.WIN;
    winner.stateFrame = 0;
    this.announce = 'K.O.!';
    this.announceSub = `${winner.name} takes round ${this.round}`;
    this.phase = winner.roundsWon >= ROUNDS_TO_WIN ? PHASE.MATCH_END : PHASE.ROUND_END;
    this.phaseFrame = 0;
    if (this.phase === PHASE.MATCH_END) {
      this.winner = winner;
      this.announce = `${winner.name} WINS!`;
      this.announceSub = `final score ${this.p1.roundsWon} – ${this.p2.roundsWon} · press R for rematch`;
      if (sound) sound.win();
    } else if (sound) sound.ko();
    events.push({ type: 'ko', winner: winner.name });
  }

  endRoundByTime(events, sound) {
    const winner = this.p1.hp === this.p2.hp ? null : (this.p1.hp > this.p2.hp ? this.p1 : this.p2);
    if (!winner) {
      // A drawn round replays: nobody scores, same round again.
      this.announce = 'DRAW';
      this.announceSub = 'round replayed — nobody scores';
      this.phase = PHASE.ROUND_END;
      this.phaseFrame = 0;
      this.round--; // startRound is called with round+1, so cancel the increment
      events.push({ type: 'draw' });
      return;
    }
    winner.roundsWon++;
    winner.state = STATE.WIN;
    winner.stateFrame = 0;
    this.announce = 'TIME UP';
    this.announceSub = `${winner.name} takes round ${this.round} on health`;
    this.phase = winner.roundsWon >= ROUNDS_TO_WIN ? PHASE.MATCH_END : PHASE.ROUND_END;
    this.phaseFrame = 0;
    if (this.phase === PHASE.MATCH_END) {
      this.winner = winner;
      this.announce = `${winner.name} WINS!`;
      this.announceSub = `final score ${this.p1.roundsWon} – ${this.p2.roundsWon} · press R for rematch`;
      if (sound) sound.win();
    }
    events.push({ type: 'timeout', winner: winner.name });
  }

  updateFx() {
    if (this.shake > 0) this.shake *= 0.82;
    if (this.shake < 0.4) this.shake = 0;
    for (const s of this.sparks) s.life--;
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const f of this.floaters) { f.life--; f.y -= 1.1; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  // ---- CPU opponent: approach, strike in range, block sometimes, hop rarely.
  cpuIntent(me, foe) {
    const r = this.rng;
    const dist = Math.abs(foe.x - me.x);
    const intent = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
    if (me.state === STATE.HIT || me.state === STATE.ATTACK || me.state === STATE.KO) return intent;
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = foe.x > me.x ? 'left' : 'right';
    if (foe.state === STATE.ATTACK && dist < 170 && r() < 0.45) { intent.block = true; return intent; }
    if (dist > 110) { intent[toward] = true; if (r() < 0.03) intent.jump = true; return intent; }
    if (dist > 78) {
      const roll = r();
      if (roll < 0.5) intent.kick = true;
      else if (roll < 0.75) intent.jab = true;
      else intent[toward] = true;
      return intent;
    }
    const roll = r();
    if (me.meter >= 50 && roll < 0.18) intent.special = true;
    else if (roll < 0.55) intent.jab = true;
    else if (roll < 0.8) intent.kick = true;
    else intent[away] = true;
    return intent;
  }

  // Deterministic scripted demo: both fighters driven by the CPU brain.
  // Used by the screenshot scenes and the headless probe.
  demoTick(sound) {
    const i1 = this.cpuIntent(this.p1, this.p2);
    const i2 = this.cpuIntent(this.p2, this.p1);
    return this.tick(i1, i2, sound);
  }
}
