// Ember vs Tide — entry point: game loop, menus, rematch, and the
// deterministic screenshot scenes (?shot=cover|fight|ko|super&seed=N).
// A shot scene scripts both fighters, runs a fixed number of ticks, then
// renders one frame and raises window.__shotReady for the screenshot driver.
import { Match, PHASE } from './engine.js';
import { Input } from './input.js';
import { renderFrame } from './render.js';
import { createSoundBank } from './audio.js';
import { CANVAS_W, CANVAS_H } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = createSoundBank();
const input = new Input();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const match = new Match(seed);

let frame = 0;
let lastTime = 0;
let accumulator = 0;

function emptyIntent() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}

function handleMenuKeys() {
  if (input.wasPressed('Digit1')) { sound.unlock(); match.startMatch(true); }
  if (input.wasPressed('Digit2')) { sound.unlock(); match.startMatch(false); }
  if (input.wasPressed('Enter')) { sound.unlock(); match.startMatch(false); }
}

function handleMatchKeys() {
  if (input.wasPressed('KeyR')) { sound.unlock(); match.startMatch(match.vsCpu); }
  if (input.wasPressed('KeyM')) { sound.toggleMute(); }
  if (input.wasPressed('Escape')) { match.phase = PHASE.MENU; match.phaseFrame = 0; }
}

function step() {
  frame++;
  if (match.phase === PHASE.MENU) {
    handleMenuKeys();
  } else {
    handleMatchKeys();
    const i1 = input.intentFor('p1');
    const i2 = match.vsCpu ? match.cpuIntent(match.p2, match.p1) : input.intentFor('p2');
    match.tick(i1, i2, sound);
  }
  renderFrame(ctx, match, frame);
  input.endFrame();
}

function loop(ts) {
  requestAnimationFrame(loop);
  if (!lastTime) lastTime = ts;
  accumulator += Math.min(100, ts - lastTime);
  lastTime = ts;
  while (accumulator >= 1000 / 60) {
    accumulator -= 1000 / 60;
    step();
  }
}

// Mouse: the two menu buttons are clickable, and clicking the canvas
// during a match unlocks audio (browsers require a gesture for sound).
canvas.addEventListener('mousedown', (e) => {
  sound.unlock();
  if (match.phase !== PHASE.MENU) return;
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (CANVAS_W / rect.width);
  const y = (e.clientY - rect.top) * (CANVAS_H / rect.height);
  if (y >= 300 && y <= 346) {
    if (x >= 470 && x <= 630) match.startMatch(true);
    if (x >= 650 && x <= 810) match.startMatch(false);
  }
});

// ---- Screenshot scenes: fixed seed, fixed script, one rendered frame. ----
function runShotScene() {
  const shot = params.get('shot');
  if (!shot) return false;
  // Hide the key legend so the 480px canvas fits the 1280x480 shot exactly.
  const help = document.getElementById('help');
  if (help) help.style.display = 'none';
  match.startMatch(false);
  // Skip the intro so the frame shows live combat, not the countdown.
  match.phase = PHASE.FIGHT;
  match.phaseFrame = 0;
  match.announce = '';
  const scenes = {
    // Cover: mid-fight clash, both healthy, sparks flying.
    cover: { ticks: 240, setup(m) { m.p1.meter = 62; m.p2.meter = 41; } },
    // A kick landing clean: spark burst + damage floater visible.
    fight: { ticks: 200, setup(m) { m.p1.x = 560; m.p2.x = 640; m.p1.meter = 30; m.p2.meter = 55; } },
    // KO: Tide down, Ember in the win pose, big K.O. announcement.
    ko: { ticks: 0, setup(m) { m.p2.hp = 1; m.p1.x = 560; m.p2.x = 660; m.p1.meter = 88; } },
    // Special: Ember's Cinder Rush mid-flight, meter full, aura ring out.
    super: { ticks: 0, setup(m) { m.p1.x = 480; m.p2.x = 700; m.p1.meter = 100; m.p2.meter = 100; } },
  };
  const scene = scenes[shot];
  if (!scene) return false;
  scene.setup(match);
  for (let i = 0; i < scene.ticks; i++) match.demoTick(null);
  if (shot === 'ko') {
    // Script the finishing blow deterministically: Ember jabs until Tide drops.
    let guard = 0;
    while (match.p2.alive && guard++ < 600) {
      const i1 = { ...emptyIntent(), jab: guard % 24 === 0 };
      match.tick(i1, emptyIntent(), null);
    }
    // Let the KO announcement settle and the hit spark / floater fade.
    for (let i = 0; i < 30; i++) match.tick(emptyIntent(), emptyIntent(), null);
  }
  if (shot === 'super') {
    // Ember fires the special point-blank so the aura and spark are in frame.
    match.tick({ ...emptyIntent(), special: true }, emptyIntent(), null);
    for (let i = 0; i < 16; i++) match.tick(emptyIntent(), emptyIntent(), null);
  }
  renderFrame(ctx, match, 120);
  window.__shotReady = true;
  window.__shotInfo = {
    shot, seed,
    p1hp: match.p1.hp, p2hp: match.p2.hp,
    phase: match.phase, announce: match.announce,
    rounds: `${match.p1.roundsWon}-${match.p2.roundsWon}`,
  };
  return true;
}

if (!runShotScene()) {
  requestAnimationFrame(loop);
}
