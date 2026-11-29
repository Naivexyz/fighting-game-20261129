// Ember vs Tide — all drawing: sunset arena, vector fighters, hit sparks,
// health bars, timer, meter, announcements. Nothing is an image file:
// every pixel is drawn from code, so the game needs zero network requests.
import { CANVAS_W, CANVAS_H, GROUND_Y, MAX_HP, MAX_METER, SPECIAL_COST } from './config.js';
import { STATE } from './fighter.js';
import { PHASE } from './engine.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawStage(ctx, t) {
  // Dusk sky: deep violet up top, ember orange at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#1b1038');
  sky.addColorStop(0.45, '#5b2160');
  sky.addColorStop(0.75, '#c65a3a');
  sky.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Low sun with a soft halo.
  const sunX = CANVAS_W / 2, sunY = 235;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
  halo.addColorStop(0.35, 'rgba(255, 150, 70, 0.55)');
  halo.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = '#ffd678';
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  // Distant ridge, two layers.
  ctx.fillStyle = '#3a1d55';
  ctx.beginPath(); ctx.moveTo(0, 300);
  for (let x = 0; x <= CANVAS_W; x += 160) ctx.lineTo(x, 268 + ((x * 37) % 46));
  ctx.lineTo(CANVAS_W, 340); ctx.lineTo(0, 340); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a1440';
  ctx.beginPath(); ctx.moveTo(0, 330);
  for (let x = 0; x <= CANVAS_W; x += 120) ctx.lineTo(x, 312 + ((x * 53) % 30));
  ctx.lineTo(CANVAS_W, 360); ctx.lineTo(0, 360); ctx.closePath(); ctx.fill();
  // Arena floor: warm wooden planks with a centre emblem.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, CANVAS_H);
  floor.addColorStop(0, '#7a4a26');
  floor.addColorStop(1, '#4a2a14');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let y = GROUND_Y + 14; y < CANVAS_H; y += 22) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CANVAS_W, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 214, 120, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(CANVAS_W / 2, GROUND_Y + 34, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 214, 120, 0.35)';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('E × T', CANVAS_W / 2, GROUND_Y + 39);
  // Braziers at both ends, flame flicker driven by time.
  drawBrazier(ctx, 84, GROUND_Y, t);
  drawBrazier(ctx, CANVAS_W - 84, GROUND_Y, t);
}

function drawBrazier(ctx, x, y, t) {
  ctx.fillStyle = '#2c1a0e';
  ctx.fillRect(x - 14, y - 26, 28, 26);
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(x - 20, y - 32, 40, 8);
  const flick = Math.sin(t * 0.35 + x) * 3;
  ctx.fillStyle = '#ff8c2f';
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 32);
  ctx.quadraticCurveTo(x - 14, y - 58 + flick, x, y - 66 + flick);
  ctx.quadraticCurveTo(x + 14, y - 58 - flick, x + 11, y - 32);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23d';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 32);
  ctx.quadraticCurveTo(x - 8, y - 48, x, y - 54);
  ctx.quadraticCurveTo(x + 8, y - 48, x + 6, y - 32);
  ctx.closePath(); ctx.fill();
}

// One fighter, drawn as a stylised vector duellist. Silhouettes differ:
// Ember is lean with a flame crest; Tide is broad with a wave crest.
export function drawFighter(ctx, f, t) {
  const d = f.def;
  const h = d.height;
  const w = d.width;
  const x = f.x;
  const feetY = f.y;
  const dir = f.facing;
  const flash = f.hitFlash > 0;
  ctx.save();
  ctx.translate(x, feetY);
  // Shadow.
  const airH = Math.max(0, GROUND_Y - feetY);
  ctx.fillStyle = `rgba(0,0,0,${0.35 - Math.min(0.2, airH / 900)})`;
  ctx.beginPath();
  ctx.ellipse(0, GROUND_Y - feetY + 6, w * 0.75, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.state === STATE.KO) {
    drawDowned(ctx, f, d, dir);
    ctx.restore();
    return;
  }
  const lean = f.state === STATE.HIT ? -0.22 * dir : f.state === STATE.WIN ? -0.08 * dir : 0.06 * dir;
  const bob = f.state === STATE.IDLE ? Math.sin(t * 0.12) * 2 : 0;
  const step = f.state === STATE.WALK ? Math.sin(f.walkCycle) * 7 : 0;
  const crouch = f.state === STATE.BLOCK ? 10 : 0;
  ctx.rotate(lean);
  const hipY = -h * 0.52 + crouch;
  const shoulderY = -h * 0.86 + crouch + bob;
  const headY = -h * 0.97 + crouch + bob;
  // Legs.
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(-8 + step, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(10 - step, 0); ctx.stroke();
  // Torso.
  ctx.fillStyle = flash ? '#ffffff' : d.body;
  rr(ctx, -w / 2, shoulderY, w, hipY - shoulderY + 6, 10);
  ctx.fill();
  ctx.fillStyle = d.dark;
  ctx.fillRect(-w / 2, shoulderY + (hipY - shoulderY) * 0.55, w, 5);
  // Belt + emblem.
  ctx.fillStyle = d.accent;
  ctx.fillRect(-w / 2, hipY - 4, w, 7);
  // Head.
  ctx.fillStyle = flash ? '#ffffff' : '#f2c79b';
  ctx.beginPath(); ctx.arc(6 * dir, headY, 13, 0, Math.PI * 2); ctx.fill();
  // Hair crest: Ember flame spikes, Tide wave sweep.
  ctx.fillStyle = flash ? '#ffffff' : d.hair;
  ctx.beginPath();
  if (d.id === 'ember') {
    ctx.moveTo(-8, headY - 8);
    ctx.lineTo(-2, headY - 30);
    ctx.lineTo(4, headY - 14);
    ctx.lineTo(10, headY - 28);
    ctx.lineTo(16, headY - 10);
    ctx.lineTo(18, headY - 4);
    ctx.closePath();
  } else {
    ctx.moveTo(-8, headY - 6);
    ctx.quadraticCurveTo(2, headY - 30, 20 * dir, headY - 16);
    ctx.quadraticCurveTo(8, headY - 12, 2, headY - 6);
    ctx.closePath();
  }
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(10 * dir, headY - 2, 2.2, 0, Math.PI * 2); ctx.fill();
  drawArms(ctx, f, d, dir, shoulderY, flash);
  ctx.restore();
}

function drawArms(ctx, f, d, dir, shoulderY, flash) {
  const reach = f.attackLunge;
  const guardX = 14 * dir;
  ctx.strokeStyle = flash ? '#ffffff' : d.body;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  if (f.state === STATE.ATTACK && f.move) {
    const ext = reach * (f.move === 'kick' ? 46 : 52);
    const armY = f.move === 'kick' ? shoulderY + 26 : shoulderY + 8;
    // Striking limb stretches toward the opponent.
    ctx.beginPath(); ctx.moveTo(0, armY); ctx.lineTo(dir * ext, armY + (f.move === 'kick' ? 6 : -4)); ctx.stroke();
    ctx.fillStyle = d.accent;
    ctx.beginPath(); ctx.arc(dir * ext, armY + (f.move === 'kick' ? 6 : -4), f.move === 'kick' ? 9 : 8, 0, Math.PI * 2); ctx.fill();
    // Rear arm tucked.
    ctx.beginPath(); ctx.moveTo(0, shoulderY + 6); ctx.lineTo(-10 * dir, shoulderY + 22); ctx.stroke();
    if (f.move === 'special') {
      // Special aura: bright ring around the striking fist.
      ctx.strokeStyle = d.accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(dir * ext, armY - 4, 16 + reach * 8, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (f.state === STATE.BLOCK) {
    // Both forearms crossed in front — the block must read at a glance.
    ctx.strokeStyle = '#dfe9ff';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(0, shoulderY + 4); ctx.lineTo(guardX + 6, shoulderY + 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, shoulderY + 20); ctx.lineTo(guardX + 8, shoulderY + 2); ctx.stroke();
    ctx.fillStyle = 'rgba(180, 220, 255, 0.25)';
    ctx.beginPath(); ctx.arc(guardX, shoulderY + 14, 26, 0, Math.PI * 2); ctx.fill();
  } else {
    const swing = f.state === STATE.WALK ? Math.sin(f.walkCycle) * 6 : Math.sin(Date.now() * 0.004) * 1.5;
    ctx.beginPath(); ctx.moveTo(0, shoulderY + 4); ctx.lineTo(guardX + swing, shoulderY + 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, shoulderY + 8); ctx.lineTo(-8 * dir, shoulderY + 26 - swing); ctx.stroke();
  }
}

function drawDowned(ctx, f, d, dir) {
  // Lying flat, crest askew: the round is over for this fighter.
  ctx.rotate(-Math.PI / 2 * 0.92 * dir);
  ctx.fillStyle = d.dark;
  rr(ctx, -6, -f.height * 0.5, 12, f.height * 0.5, 6);
  ctx.fill();
  ctx.fillStyle = d.body;
  rr(ctx, -f.width / 2, -f.height * 0.52, f.width, 26, 10);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(f.width / 2 + 8, -f.height * 0.52 + 12, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = d.hair;
  ctx.beginPath(); ctx.arc(f.width / 2 + 8, -f.height * 0.52 + 2, 10, Math.PI, 0); ctx.fill();
  // Dizzy stars.
  ctx.fillStyle = '#ffd23d';
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.6;
    ctx.beginPath();
    ctx.arc(f.width / 2 + 26 + Math.cos(a) * 12, -f.height * 0.52 - 6 + Math.sin(a) * 10, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSparks(ctx, match) {
  for (const s of match.sparks) {
    const p = s.life / s.maxLife;
    const col = s.kind === 'block' ? '#9fd8ff' : s.kind === 'special' ? '#ffcf3d' : '#ffe9a8';
    ctx.save();
    ctx.globalAlpha = Math.min(1, p + 0.3);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + s.life * 0.15;
      const r0 = 4, r1 = 10 + (1 - p) * 26;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0);
      ctx.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(s.x, s.y, 5 + (1 - p) * 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const fl of match.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, fl.life / 12);
    ctx.fillStyle = fl.color;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillText(fl.text, fl.x, fl.y);
    ctx.restore();
  }
}

export function drawHud(ctx, match) {
  const barW = 470, barH = 24, y = 18;
  // P1 (left) health bar drains right-to-left visually from the centre.
  drawHealthBar(ctx, 40, y, barW, barH, match.p1, false);
  drawHealthBar(ctx, CANVAS_W - 40 - barW, y, barW, barH, match.p2, true);
  // Timer in the middle.
  ctx.fillStyle = '#14102a';
  ctx.beginPath(); ctx.arc(CANVAS_W / 2, y + barH / 2 + 2, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, match.timer)), CANVAS_W / 2, y + barH / 2 + 12);
  // Names + round pips under the bars.
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = match.p1.def.light;
  ctx.fillText('P1 · EMBER 余烬', 40, y + barH + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = match.p2.def.light;
  ctx.fillText('TIDE 浪潮 · P2', CANVAS_W - 40, y + barH + 24);
  drawPips(ctx, 40, y + barH + 36, match.p1.roundsWon);
  drawPips(ctx, CANVAS_W - 40, y + barH + 36, match.p2.roundsWon, true);
  // Meter bars at the bottom, labelled with the special's name and cost.
  drawMeter(ctx, 40, CANVAS_H - 34, barW, match.p1, false);
  drawMeter(ctx, CANVAS_W - 40 - barW, CANVAS_H - 34, barW, match.p2, true);
}

function drawHealthBar(ctx, x, y, w, h, f, rightAlign) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6); ctx.fill();
  ctx.fillStyle = '#3d0a0a';
  rr(ctx, x, y, w, h, 5); ctx.fill();
  const frac = Math.max(0, f.hp / MAX_HP);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (frac > 0.5) { grad.addColorStop(0, '#ffe14d'); grad.addColorStop(1, '#7ee081'); }
  else if (frac > 0.25) { grad.addColorStop(0, '#ffb347'); grad.addColorStop(1, '#ff7a2f'); }
  else { grad.addColorStop(0, '#ff5a3c'); grad.addColorStop(1, '#d21f1f'); }
  ctx.fillStyle = grad;
  const fw = Math.round(w * frac);
  if (fw > 0) {
    if (rightAlign) { rr(ctx, x + w - fw, y, fw, h, 5); }
    else { rr(ctx, x, y, fw, h, 5); }
    ctx.fill();
  }
  // HP number inside the bar, vertically centred — never colliding
  // with the fighter name drawn underneath.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = rightAlign ? 'right' : 'left';
  ctx.fillText(`${f.hp}`, rightAlign ? x + w - 8 : x + 8, y + h / 2 + 5);
}

function drawPips(ctx, x, y, won, rightAlign) {
  for (let i = 0; i < 2; i++) {
    const px = rightAlign ? x - 10 - i * 26 : x + 10 + i * 26;
    ctx.fillStyle = i < won ? '#ffd23d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(px, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawMeter(ctx, x, y, w, f, rightAlign) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, 16, 6); ctx.fill();
  ctx.fillStyle = '#10203a';
  rr(ctx, x, y, w, 10, 5); ctx.fill();
  const frac = f.meter / MAX_METER;
  const fw = Math.round(w * frac);
  if (fw > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, '#2fa8ff'); g.addColorStop(1, '#ffd23d');
    ctx.fillStyle = g;
    rr(ctx, rightAlign ? x + w - fw : x, y, fw, 10, 5); ctx.fill();
  }
  ctx.fillStyle = f.meter >= SPECIAL_COST ? '#ffd23d' : 'rgba(255,255,255,0.65)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = rightAlign ? 'right' : 'left';
  const label = f.meter >= SPECIAL_COST
    ? `${f.def.specialName} READY — ${f.def.id === 'ember' ? 'H' : '.'}`
    : `${f.def.specialName} · ${Math.floor(f.meter)}/50`;
  ctx.fillText(label, rightAlign ? x + w : x, y + 26);
}

export function drawAnnouncement(ctx, match) {
  if (!match.announce || match.phase === PHASE.FIGHT) return;
  const cx = CANVAS_W / 2, cy = 170;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.lineWidth = 10;
  ctx.strokeText(match.announce, cx, cy);
  const grad = ctx.createLinearGradient(0, cy - 50, 0, cy + 10);
  grad.addColorStop(0, '#ffe14d'); grad.addColorStop(1, '#ff7a2f');
  ctx.fillStyle = grad;
  ctx.fillText(match.announce, cx, cy);
  if (match.announceSub) {
    ctx.font = 'bold 21px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 5;
    ctx.strokeText(match.announceSub, cx, cy + 40);
    ctx.fillText(match.announceSub, cx, cy + 40);
  }
  ctx.restore();
}

export function drawMenu(ctx, match, t) {
  drawStage(ctx, t);
  // Idle fighters facing each other behind the title panel.
  drawFighter(ctx, match.p1, t);
  drawFighter(ctx, match.p2, t);
  ctx.fillStyle = 'rgba(10, 6, 26, 0.72)';
  rr(ctx, 240, 58, CANVAS_W - 480, 210, 18); ctx.fill();
  ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3;
  rr(ctx, 240, 58, CANVAS_W - 480, 210, 18); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('EMBER vs TIDE', CANVAS_W / 2, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('余烬对决浪潮 · a two-player fighting game', CANVAS_W / 2, 164);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#cfe6ff';
  ctx.fillText('P1  EMBER — WASD move · S block · F punch · G kick · H special', CANVAS_W / 2, 200);
  ctx.fillText('P2  TIDE — Arrows move · ↓ block · K punch · L kick · . special', CANVAS_W / 2, 226);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 20px sans-serif';
  const blink = Math.floor(t / 30) % 2 === 0;
  if (blink) ctx.fillText('press  1  vs CPU   ·   2  two players   ·   click a button below', CANVAS_W / 2, 258);
  // Clickable buttons (mouse support).
  drawMenuButton(ctx, 470, 300, 160, 46, '1 · VS CPU');
  drawMenuButton(ctx, 650, 300, 160, 46, '2 · 2 PLAYERS');
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px sans-serif';
  ctx.fillText('Best of 3 rounds · 60s timer · first to 2 round wins · M mute', CANVAS_W / 2, 386);
}

function drawMenuButton(ctx, x, y, w, h, label) {
  ctx.fillStyle = '#ff7a2f';
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 29);
}

export function renderFrame(ctx, match, t) {
  ctx.save();
  if (match.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStage(ctx, t);
  drawFighter(ctx, match.p1, t);
  drawFighter(ctx, match.p2, t);
  drawSparks(ctx, match);
  ctx.restore();
  if (match.phase === PHASE.MENU) { drawMenu(ctx, match, t); return; }
  drawHud(ctx, match);
  drawAnnouncement(ctx, match);
}
