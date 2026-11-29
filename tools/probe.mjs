// Ember vs Tide — headless self-test probe (Node, no browser).
// Imports the real engine modules and drives real hit resolution, round
// endings and AI-vs-AI matches. Prints measured numbers; exits non-zero
// on any failed assertion. Run: node tools/probe.mjs
import { Match, PHASE } from '../game/src/engine.js';
import { MOVES } from '../game/src/config.js';
import { STATE } from '../game/src/fighter.js';

let checks = 0;
let failures = 0;
function check(name, cond, detail = '') {
  checks++;
  if (cond) console.log(`PASS ${name}${detail ? ' — ' + detail : ''}`);
  else { failures++; console.log(`FAIL ${name}${detail ? ' — ' + detail : ''}`); }
}
const empty = () => ({ left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false });
function startFight(m) { m.startMatch(false); m.phase = PHASE.FIGHT; m.phaseFrame = 0; m.announce = ''; }

// 1. Jab hits inside its range, misses outside it.
{
  const m = new Match(7); startFight(m);
  m.p1.x = 500; m.p2.x = 560; // body gap 10px, well inside jab reach 72
  const hpBefore = m.p2.hp;
  m.tick({ ...empty(), jab: true }, empty(), null);
  for (let i = 0; i < 12; i++) m.tick(empty(), empty(), null);
  check('jab hits at 10px gap', m.p2.hp === hpBefore - MOVES.jab.damage, `hp ${hpBefore} -> ${m.p2.hp}`);
}
{
  const m = new Match(7); startFight(m);
  m.p1.x = 300; m.p2.x = 700; // body gap 350px, far outside every reach
  const hpBefore = m.p2.hp;
  m.tick({ ...empty(), jab: true }, empty(), null);
  for (let i = 0; i < 12; i++) m.tick(empty(), empty(), null);
  check('jab misses at 350px gap', m.p2.hp === hpBefore, `hp stayed ${m.p2.hp}`);
}
// 2. Kick outranges the jab: hits at a gap where the jab whiffs.
{
  const m = new Match(7); startFight(m);
  m.p1.x = 500; m.p2.x = 620; // body gap 70px: jab reach 72... use 80px gap
  m.p2.x = 640; // body gap 80px > jab 72, < kick 98
  const hpBefore = m.p2.hp;
  m.tick({ ...empty(), jab: true }, empty(), null);
  for (let i = 0; i < 20; i++) m.tick(empty(), empty(), null); // jab is 17 frames; wait it out
  const afterJab = m.p2.hp;
  m.p1.x = 500; m.p2.x = 630;
  m.tick({ ...empty(), kick: true }, empty(), null);
  for (let i = 0; i < 20; i++) m.tick(empty(), empty(), null);
  check('kick outranges jab (80px gap)', afterJab === hpBefore && m.p2.hp === hpBefore - MOVES.kick.damage,
    `after jab ${afterJab}, after kick ${m.p2.hp}`);
}
// 3. Blocking turns a jab into 1 chip damage and counts as a block.
{
  const m = new Match(7); startFight(m);
  m.p1.x = 500; m.p2.x = 560;
  const hpBefore = m.p2.hp;
  m.tick({ ...empty(), jab: true }, { ...empty(), block: true }, null);
  for (let i = 0; i < 12; i++) m.tick(empty(), { ...empty(), block: true }, null);
  check('block reduces jab to 1 chip', m.p2.hp === hpBefore - 1, `hp ${hpBefore} -> ${m.p2.hp}`);
  check('block counted in stats', m.stats.blocks === 1, `blocks=${m.stats.blocks}`);
}
// 4. Special needs 50 meter, spends it, and deals 16 damage.
{
  const m = new Match(7); startFight(m);
  m.p1.x = 500; m.p2.x = 580; m.p1.meter = 40;
  m.tick({ ...empty(), special: true }, empty(), null);
  check('special refused below 50 meter', m.p1.state !== STATE.ATTACK || m.p1.move !== 'special', `state=${m.p1.state}`);
  m.p1.meter = 100;
  const hpBefore = m.p2.hp;
  m.tick({ ...empty(), special: true }, empty(), null);
  for (let i = 0; i < 30; i++) m.tick(empty(), empty(), null);
  check('special spends 50 meter and deals 16', m.p1.meter === 50 && m.p2.hp === hpBefore - 16,
    `meter=${m.p1.meter} hp ${hpBefore} -> ${m.p2.hp}`);
}
// 5. A KO ends the round with a winner and a round score.
{
  const m = new Match(7); startFight(m);
  m.p1.x = 500; m.p2.x = 560; m.p2.hp = 5;
  m.tick({ ...empty(), jab: true }, empty(), null);
  for (let i = 0; i < 20; i++) m.tick(empty(), empty(), null);
  check('KO ends round, winner scores', m.phase === PHASE.ROUND_END && m.p1.roundsWon === 1 && m.p2.state === STATE.KO,
    `phase=${m.phase} rounds=${m.p1.roundsWon}-${m.p2.roundsWon}`);
}
// 6. Timeout awards the round to the healthier fighter.
{
  const m = new Match(7); startFight(m);
  m.timer = 1; m.timerFrame = 59;
  m.p1.hp = 80; m.p2.hp = 55;
  m.tick(empty(), empty(), null);
  check('timeout awards round to higher HP', m.phase === PHASE.ROUND_END && m.p1.roundsWon === 1,
    `phase=${m.phase} rounds=${m.p1.roundsWon}-${m.p2.roundsWon}`);
}
// 7. AI-vs-AI smoke: 5 seeded matches finish without exceptions or NaN,
//    and every match produces a winner within the frame budget.
{
  let finished = 0;
  let totalHits = 0;
  let bad = 0;
  for (let s = 1; s <= 5; s++) {
    const m = new Match(s * 13);
    m.startMatch(true);
    let frames = 0;
    while (m.phase !== PHASE.MATCH_END && frames < 60 * 60 * 4) { m.demoTick(null); frames++; }
    if (m.phase === PHASE.MATCH_END) finished++;
    totalHits += m.stats.hitsLanded;
    if (!Number.isFinite(m.p1.x) || !Number.isFinite(m.p2.x) || !Number.isFinite(m.p1.hp)) bad++;
  }
  check('5 seeded AI matches finish with a winner', finished === 5, `${finished}/5 finished`);
  check('AI matches land hits (no NaN, no stalls)', totalHits > 20 && bad === 0, `total hits=${totalHits} across 5 matches`);
  console.log(`INFO ai-vs-ai total hits across 5 matches: ${totalHits}`);
}
// 8. Determinism: same seed, same demo ticks, same HP.
{
  const run = () => { const m = new Match(42); m.startMatch(true); for (let i = 0; i < 900; i++) m.demoTick(null); return [m.p1.hp, m.p2.hp, m.p1.x, m.p2.x, m.stats.hitsLanded]; };
  const a = run(), b = run();
  check('same seed reproduces the same match', JSON.stringify(a) === JSON.stringify(b), `run A ${JSON.stringify(a)}`);
}
console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
