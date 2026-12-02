// NOVA DRIFT — everything the player sees. One canvas, drawn in layers:
// deep space and nebula, the arena ring and the gravity star, then bullets,
// enemies, power-ups, the ship, particles and floating score text, and
// finally the HUD and the screen overlays (title, pause, game over). The
// HUD is drawn in the canvas so the screenshots carry it: score at the top,
// lives in the top-left corner, wave at the top right.
import { ARENA, COLORS, COMBO, POWERUPS, SHIP, VIEW } from './config.js';
import { waveBanner } from './world.js';

const TAU = Math.PI * 2;

function fract(n) {
  return n - Math.floor(n);
}

function poly(ctx, x, y, points, fill, stroke, glow) {
  ctx.beginPath();
  ctx.moveTo(x + points[0][0], y + points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(x + points[i][0], y + points[i][1]);
  ctx.closePath();
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14;
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

function circle(ctx, x, y, r, fill, glow) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.55, '#0a0f24');
  g.addColorStop(1, '#12081f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Nebula blobs, fixed in the sky so the field feels deep.
  const blobs = [
    [220, 150, 260, 'rgba(64, 32, 120, 0.20)'],
    [1060, 560, 300, 'rgba(16, 80, 110, 0.18)'],
    [980, 120, 200, 'rgba(120, 30, 70, 0.14)'],
    [180, 600, 220, 'rgba(30, 60, 130, 0.14)'],
  ];
  for (const [x, y, r, color] of blobs) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Twinkling starfield.
  for (const s of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(world.time * s.speed + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe6ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
}

function drawArena(ctx, world) {
  // The ring the ship bounces off.
  ctx.save();
  ctx.strokeStyle = COLORS.ring;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.shadowColor = '#3d5bff';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.ring, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // The gravity star: pulsing corona, bright core, rotating rays.
  const pulse = 1 + Math.sin(world.time * 2.2) * 0.06;
  const corona = ctx.createRadialGradient(ARENA.cx, ARENA.cy, 0, ARENA.cx, ARENA.cy, ARENA.starRadius * 3.4 * pulse);
  corona.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  corona.addColorStop(0.35, 'rgba(255, 120, 50, 0.22)');
  corona.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = corona;
  ctx.fillRect(ARENA.cx - 220, ARENA.cy - 220, 440, 440);
  ctx.save();
  ctx.translate(ARENA.cx, ARENA.cy);
  ctx.rotate(world.time * 0.4);
  ctx.strokeStyle = 'rgba(255, 200, 110, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(TAU / 8);
    ctx.beginPath();
    ctx.moveTo(ARENA.starRadius + 4, 0);
    ctx.lineTo(ARENA.starRadius + 16 + Math.sin(world.time * 3 + i) * 5, 0);
    ctx.stroke();
  }
  ctx.restore();
  circle(ctx, ARENA.cx, ARENA.cy, ARENA.starRadius * pulse, COLORS.starCore, COLORS.starGlow);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(ARENA.cx - 10, ARENA.cy - 12, 9, 0, TAU);
  ctx.fill();
}

function drawShip(ctx, ship, time) {
  if (!ship.alive) return;
  // Respawn blink: the ship flashes while invulnerable.
  if (ship.invuln > 0 && Math.floor(time * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, -6);
    ctx.closePath();
    ctx.fillStyle = COLORS.shipFlame;
    ctx.shadowColor = COLORS.shipFlame;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  poly(ctx, 0, 0, [[18, 0], [-12, 10], [-6, 0], [-12, -10]], '#0e2a3a', COLORS.ship, COLORS.ship);
  ctx.fillStyle = COLORS.ship;
  ctx.beginPath();
  ctx.arc(2, 0, 3.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (ship.shield) {
    ctx.save();
    ctx.strokeStyle = COLORS.shield;
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 6);
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.shield;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, SHIP.radius + 9, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.type === 'drifter') {
    ctx.rotate(e.angle);
    poly(ctx, 0, 0, [[16, 0], [-12, 12], [-6, 0], [-12, -12]], '#2a0a18', e.color, e.color);
  } else if (e.type === 'spinner') {
    ctx.rotate(e.angle);
    const pts = [];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      pts.push([Math.cos(a) * 18, Math.sin(a) * 18]);
    }
    poly(ctx, 0, 0, pts, '#1d1038', e.color, e.color);
    circle(ctx, 0, 0, 6, e.color, e.color);
  } else if (e.type === 'splitter') {
    ctx.rotate(e.angle * 0.5);
    poly(ctx, 0, 0, [[20, 20], [-20, 20], [-20, -20], [20, -20]], '#2e2208', e.color, e.color);
    ctx.rotate(-e.angle);
    ctx.fillStyle = e.color;
    ctx.fillRect(-3, -3, 6, 6);
  } else if (e.type === 'mini') {
    ctx.rotate(e.angle);
    poly(ctx, 0, 0, [[10, 0], [-8, 8], [-4, 0], [-8, -8]], '#2e1408', e.color, e.color);
  } else if (e.type === 'comet') {
    ctx.rotate(Math.atan2(e.vy, e.vx));
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(-10 - 26, 0);
    ctx.lineTo(-10, -4);
    ctx.closePath();
    ctx.fillStyle = e.color;
    ctx.fill();
    ctx.globalAlpha = 1;
    circle(ctx, 0, 0, 12, '#0e2e12', e.color);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3, -3, 3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // Spinner health pips: two hits to kill, so show both.
  if (e.type === 'spinner' && e.hp === 1) {
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 5, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHud(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // Score, top centre.
  ctx.font = "700 30px 'Courier New', monospace";
  ctx.fillStyle = COLORS.text;
  ctx.shadowColor = 'rgba(61, 242, 255, 0.7)';
  ctx.shadowBlur = 10;
  ctx.fillText(`SCORE ${String(world.score).padStart(6, '0')}`, VIEW.width / 2, 14);
  ctx.shadowBlur = 0;
  // Combo meter under the score while it lives.
  if (world.combo > 1) {
    const frac = world.comboTimer / COMBO.window;
    ctx.font = "700 16px 'Courier New', monospace";
    ctx.fillStyle = world.mult >= 4 ? '#ffe14d' : COLORS.text;
    ctx.fillText(`COMBO x${world.mult}  (${world.combo})`, VIEW.width / 2, 50);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(VIEW.width / 2 - 70, 72, 140, 5);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(VIEW.width / 2 - 70, 72, 140 * frac, 5);
  }
  // Lives, top-left corner, as little ships.
  ctx.textAlign = 'left';
  ctx.font = "700 15px 'Courier New', monospace";
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('LIVES', 20, 16);
  for (let i = 0; i < Math.max(0, world.lives); i += 1) {
    const x = 24 + i * 26;
    const y = 48;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    poly(ctx, 0, 0, [[11, 0], [-7, 6], [-4, 0], [-7, -6]], '#0e2a3a', COLORS.ship, null);
    ctx.restore();
  }
  // Wave, top-right corner.
  ctx.textAlign = 'right';
  ctx.font = "700 15px 'Courier New', monospace";
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('WAVE', VIEW.width - 20, 16);
  ctx.font = "700 30px 'Courier New', monospace";
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(world.wave).padStart(2, '0'), VIEW.width - 20, 34);
  // Active power-up timers, bottom-left.
  const ship = world.ship;
  let py = VIEW.height - 28;
  ctx.textAlign = 'left';
  ctx.font = "700 14px 'Courier New', monospace";
  if (ship.shield) {
    ctx.fillStyle = POWERUPS.shield.color;
    ctx.fillText('◆ SHIELD', 20, py);
    py -= 22;
  }
  if (ship.rapid > 0) {
    ctx.fillStyle = POWERUPS.rapid.color;
    ctx.fillText(`◆ RAPID ${ship.rapid.toFixed(0)}s`, 20, py);
    py -= 22;
  }
  if (ship.spread > 0) {
    ctx.fillStyle = POWERUPS.spread.color;
    ctx.fillText(`◆ SPREAD ${ship.spread.toFixed(0)}s`, 20, py);
  }
  // Wave banner, centre screen.
  const banner = waveBanner(world);
  if (banner) {
    ctx.textAlign = 'center';
    ctx.font = "700 34px 'Courier New', monospace";
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(61, 242, 255, 0.9)';
    ctx.shadowBlur = 18;
    const alpha = Math.min(1, world.phaseT);
    ctx.globalAlpha = alpha;
    ctx.fillText(banner, VIEW.width / 2, 150);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  // Mute hint, bottom-right.
  ctx.textAlign = 'right';
  ctx.font = "14px 'Courier New', monospace";
  ctx.fillStyle = 'rgba(143, 168, 200, 0.6)';
  ctx.fillText('M mute · P pause', VIEW.width - 20, VIEW.height - 26);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "700 84px 'Courier New', monospace";
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = COLORS.ship;
  ctx.shadowBlur = 30;
  ctx.fillText('NOVA DRIFT', VIEW.width / 2, 218);
  ctx.shadowBlur = 0;
  ctx.font = "700 22px 'Courier New', monospace";
  ctx.fillStyle = COLORS.ship;
  ctx.fillText('BEND YOUR SHOTS AROUND THE STAR', VIEW.width / 2, 282);
  ctx.font = "17px 'Courier New', monospace";
  ctx.fillStyle = COLORS.text;
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire', VIEW.width / 2, 340);
  ctx.fillText('Chain kills for combo ×6 · graze enemy fire for bonus · don\'t touch the star', VIEW.width / 2, 368);
  ctx.font = "700 24px 'Courier New', monospace";
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW.width / 2, 448);
  ctx.globalAlpha = 1;
  if (world.best > 0) {
    ctx.font = "700 18px 'Courier New', monospace";
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`BEST ${world.best}`, VIEW.width / 2, 500);
  }
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.65)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "700 54px 'Courier New', monospace";
  ctx.fillStyle = COLORS.text;
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20);
  ctx.font = "18px 'Courier New', monospace";
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Press P to keep flying', VIEW.width / 2, VIEW.height / 2 + 30);
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 3, 8, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "700 64px 'Courier New', monospace";
  ctx.fillStyle = '#ff5e7a';
  ctx.shadowColor = '#ff3d7f';
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', VIEW.width / 2, 220);
  ctx.shadowBlur = 0;
  ctx.font = "700 30px 'Courier New', monospace";
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`FINAL SCORE  ${world.score}`, VIEW.width / 2, 310);
  ctx.font = "20px 'Courier New', monospace";
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`Reached wave ${world.wave} · ${world.kills} kills · best ${world.best}`, VIEW.width / 2, 356);
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.font = "700 24px 'Courier New', monospace";
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW.width / 2, 440);
  ctx.globalAlpha = 1;
}

// `screen` is title | play | pause | over. The world is drawn behind the
// title and game-over overlays so both screenshots show the game alive.
export function drawGame(ctx, world, screen) {
  ctx.save();
  if (world.shake > 0.5) {
    // Shake from the world's own clock, not Math.random: a staged frame is
    // the same pixels every time, while live play still jitters each frame.
    const jx = fract(Math.sin(world.time * 127.1) * 43758.5453) - 0.5;
    const jy = fract(Math.sin(world.time * 311.7) * 12543.1234) - 0.5;
    ctx.translate(jx * world.shake, jy * world.shake);
  }
  drawBackground(ctx, world);
  drawArena(ctx, world);
  // Power-ups.
  for (const p of world.powerups) {
    const def = POWERUPS[p.kind];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(world.time * 3 + p.x) * 0.2);
    poly(ctx, 0, 0, [[0, -14], [12, -7], [12, 7], [0, 14], [-12, 7], [-12, -7]], 'rgba(10, 20, 40, 0.9)', def.color, def.color);
    ctx.fillStyle = def.color;
    ctx.font = "700 13px 'Courier New', monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'shield' ? 'S' : p.kind === 'rapid' ? 'R' : '3', 0, 1);
    ctx.restore();
  }
  // Bullets.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of world.bullets) {
    circle(ctx, b.x, b.y, b.r + 2, 'rgba(191, 246, 255, 0.35)', null);
    circle(ctx, b.x, b.y, b.r, COLORS.bullet, COLORS.bullet);
  }
  for (const b of world.ebullets) {
    circle(ctx, b.x, b.y, b.r + 2, 'rgba(255, 94, 122, 0.4)', null);
    circle(ctx, b.x, b.y, b.r, COLORS.ebullet, COLORS.ebullet);
  }
  // Particles, additively, so explosions glow.
  for (const p of world.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  for (const e of world.enemies) drawEnemy(ctx, e);
  drawShip(ctx, world.ship, world.time);
  // Floating score text.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.font = "700 17px 'Courier New', monospace";
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (screen === 'title') drawTitle(ctx, world);
  else if (screen === 'pause') drawPause(ctx);
  else if (screen === 'over') drawGameOver(ctx, world);
  if (screen === 'play' || screen === 'pause') drawHud(ctx, world);
}
