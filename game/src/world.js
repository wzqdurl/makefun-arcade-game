// NOVA DRIFT — the rules. One world object holds the whole game state; the
// loop in main.js calls stepWorld once per frame and reads state.events to
// play sounds. Everything the star pulls bends: ship, bullets and enemies
// all feel its inverse-square gravity, so a shot fired past the star curves
// — the slingshot is the game's signature move.
//
// Score pays for risk: kills chain a combo multiplier, and letting an enemy
// bullet skim past the ship (a graze) pays bonus points instead of a hit.
import { ARENA, COLORS, COMBO, ENEMIES, POWERUPS, SCORE, SHIP, waveCount, waveMix, waveSpeedMul } from './config.js';
import { angleTo, chance, dist2, pick, range } from './random.js';

const TAU = Math.PI * 2;

export function createWorld(rng) {
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: rng() * 1280,
      y: rng() * 720,
      r: 0.5 + rng() * 1.6,
      tw: rng() * TAU,
      speed: 0.4 + rng() * 1.4,
    });
  }
  const world = {
    rng,
    time: 0,
    score: 0,
    best: 0,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    lives: SHIP.startLives,
    wave: 0,
    phase: 'idle', // idle | banner | fighting | clear
    phaseT: 0,
    spawnLeft: 0,
    spawnTimer: 0,
    ship: freshShip(),
    bullets: [],
    ebullets: [],
    enemies: [],
    parts: [],
    floaters: [],
    powerups: [],
    stars,
    shake: 0,
    events: [],
    over: false,
    overT: 0,
    kills: 0,
    god: false, // attract mode for the title screen: the ship cannot die
  };
  return world;
}

function freshShip() {
  return {
    x: ARENA.cx,
    y: ARENA.cy + 190,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    shield: false,
    rapid: 0,
    spread: 0,
    invuln: 0,
    fireTimer: 0,
    alive: true,
    respawn: 0,
  };
}

export function startGame(world) {
  world.score = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.mult = 1;
  world.lives = SHIP.startLives;
  world.god = false; // a real game is mortal: the title screen's attract
  // mode sets god each frame, so starting must clear it here.
  world.wave = 0;
  world.bullets = [];
  world.ebullets = [];
  world.enemies = [];
  world.parts = [];
  world.floaters = [];
  world.powerups = [];
  world.ship = freshShip();
  world.over = false;
  world.overT = 0;
  world.kills = 0;
  world.shake = 0;
  nextWave(world);
}

function nextWave(world) {
  world.wave += 1;
  world.spawnLeft = waveCount(world.wave);
  world.spawnTimer = 0.6;
  world.phase = 'banner';
  world.phaseT = 1.8;
  world.events.push('wave');
}

function bannerText(world) {
  if (world.wave === 1) return 'WAVE 1 — DRIFTERS INBOUND';
  if (world.wave === 2) return 'WAVE 2 — SPINNERS FIRE BACK';
  if (world.wave === 3) return 'WAVE 3 — SPLITTERS BREAK APART';
  if (world.wave === 4) return 'WAVE 4 — COMETS STREAK IN';
  return `WAVE ${world.wave} — HOLD THE RING`;
}

export function waveBanner(world) {
  return world.phase === 'banner' ? bannerText(world) : null;
}

function spawnEnemy(world) {
  const rng = world.rng;
  const type = pick(rng, waveMix(world.wave));
  const def = ENEMIES[type];
  // Enemies enter over the arena ring, from a random bearing.
  const bearing = rng() * TAU;
  const r = ARENA.ring + 40 + rng() * 60;
  const x = ARENA.cx + Math.cos(bearing) * r;
  const y = ARENA.cy + Math.sin(bearing) * r;
  const speedMul = waveSpeedMul(world.wave);
  const enemy = {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: def.hp,
    radius: def.radius,
    speed: def.speed * speedMul,
    score: def.score,
    color: def.color,
    angle: rng() * TAU,
    spin: range(rng, -1.5, 1.5),
    t: 0,
    fireTimer: range(rng, 1.2, 2.4),
    orbitR: range(rng, 170, 260),
    orbitA: bearing,
  };
  if (type === 'comet') {
    // A comet is already moving: straight at a point near the ship.
    const aim = angleTo(x, y, world.ship.x + range(rng, -80, 80), world.ship.y + range(rng, -80, 80));
    enemy.vx = Math.cos(aim) * enemy.speed;
    enemy.vy = Math.sin(aim) * enemy.speed;
  }
  world.enemies.push(enemy);
}

function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || COLORS.text, life: 1.1 });
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * TAU;
    const s = range(world.rng, speed * 0.3, speed);
    world.parts.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: range(world.rng, 0.4, 0.9),
      maxLife: 0.9,
      size: range(world.rng, 1.5, 4),
      color,
    });
  }
}

function applyGravity(body, pull, dt) {
  const dx = ARENA.cx - body.x;
  const dy = ARENA.cy - body.y;
  const d2 = dx * dx + dy * dy;
  const d = Math.sqrt(d2) || 1;
  const acc = (ARENA.gravity * pull) / Math.max(2500, d2);
  body.vx += (dx / d) * acc * dt;
  body.vy += (dy / d) * acc * dt;
}

function killEnemy(world, enemy, index, byBullet) {
  world.enemies.splice(index, 1);
  world.kills += 1;
  world.combo += 1;
  world.comboTimer = COMBO.window;
  world.mult = Math.min(COMBO.maxMult, 1 + Math.floor(world.combo / COMBO.step));
  const gained = enemy.score * world.mult;
  world.score += gained;
  addFloater(world, enemy.x, enemy.y, `+${gained}`, enemy.color);
  burst(world, enemy.x, enemy.y, enemy.color, enemy.type === 'splitter' ? 26 : 16, 260);
  world.events.push('kill');
  if (enemy.type === 'splitter') {
    for (let i = 0; i < 2; i += 1) {
      const mini = ENEMIES.mini;
      const a = world.rng() * TAU;
      world.enemies.push({
        type: 'mini',
        x: enemy.x + Math.cos(a) * 14,
        y: enemy.y + Math.sin(a) * 14,
        vx: Math.cos(a) * 160,
        vy: Math.sin(a) * 160,
        hp: mini.hp,
        radius: mini.radius,
        speed: mini.speed * waveSpeedMul(world.wave),
        score: mini.score,
        color: mini.color,
        angle: a,
        spin: 3,
        t: 0,
        fireTimer: 99,
        orbitR: 0,
        orbitA: 0,
      });
    }
  }
  if (chance(world.rng, SCORE.powerupDropChance)) {
    const kinds = Object.keys(POWERUPS);
    world.powerups.push({
      kind: pick(world.rng, kinds),
      x: enemy.x,
      y: enemy.y,
      vx: range(world.rng, -30, 30),
      vy: range(world.rng, -30, 30),
      t: 0,
    });
  }
  if (byBullet) world.shake = Math.min(10, world.shake + 2);
}

function damageShip(world) {
  const ship = world.ship;
  if (!ship.alive || ship.invuln > 0 || world.god) return;
  if (ship.shield) {
    ship.shield = false;
    ship.invuln = 1.2;
    burst(world, ship.x, ship.y, COLORS.shield, 22, 300);
    world.events.push('shieldBreak');
    return;
  }
  ship.alive = false;
  ship.respawn = 1.4;
  world.lives -= 1;
  world.combo = 0;
  world.mult = 1;
  world.comboTimer = 0;
  burst(world, ship.x, ship.y, COLORS.ship, 42, 380);
  burst(world, ship.x, ship.y, '#ffffff', 18, 200);
  world.shake = 16;
  world.events.push('hit');
  if (world.lives <= 0) {
    world.over = true;
    world.overT = 0;
    world.best = Math.max(world.best, world.score);
    world.events.push('gameover');
  }
}

function fireShip(world, aimX, aimY) {
  const ship = world.ship;
  const base = Math.atan2(aimY - ship.y, aimX - ship.x);
  const angles = ship.spread > 0 ? [-0.18, 0, 0.18] : [0];
  for (const off of angles) {
    const a = base + off;
    world.bullets.push({
      x: ship.x + Math.cos(a) * 20,
      y: ship.y + Math.sin(a) * 20,
      vx: Math.cos(a) * SHIP.bulletSpeed + ship.vx * 0.4,
      vy: Math.sin(a) * SHIP.bulletSpeed + ship.vy * 0.4,
      r: SHIP.bulletRadius,
      life: SHIP.bulletLife,
    });
  }
  ship.fireTimer = ship.rapid > 0 ? SHIP.rapidCooldown : SHIP.fireCooldown;
  world.events.push('shoot');
}

export function stepWorld(world, input, dt) {
  world.events = [];
  world.time += dt;
  const ship = world.ship;
  if (world.over) {
    world.overT += dt;
    updateParticles(world, dt);
    updateFloaters(world, dt);
    return;
  }

  // --- wave flow ---
  if (world.phase === 'banner') {
    world.phaseT -= dt;
    if (world.phaseT <= 0) world.phase = 'fighting';
  } else if (world.phase === 'fighting') {
    if (world.spawnLeft > 0) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        spawnEnemy(world);
        world.spawnLeft -= 1;
        world.spawnTimer = Math.max(0.25, 0.9 - world.wave * 0.05);
      }
    } else if (world.enemies.length === 0) {
      const bonus = SCORE.waveClear + SCORE.waveClearPerWave * world.wave;
      world.score += bonus;
      addFloater(world, ARENA.cx, ARENA.cy - 120, `WAVE CLEAR +${bonus}`, COLORS.rapid);
      world.phase = 'clear';
      world.phaseT = 1.4;
      world.events.push('clear');
    }
  } else if (world.phase === 'clear') {
    world.phaseT -= dt;
    if (world.phaseT <= 0) nextWave(world);
  }

  // --- combo decay ---
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.mult = 1;
    }
  }

  // --- ship ---
  if (ship.alive) {
    const mv = input ? input.moveVector() : null;
    ship.thrusting = mv !== null;
    if (mv) {
      ship.vx += mv.x * SHIP.thrust * dt;
      ship.vy += mv.y * SHIP.thrust * dt;
    }
    applyGravity(ship, ARENA.shipGravity, dt);
    const damp = Math.pow(SHIP.drag, dt * 2);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Bounce off the arena ring.
    const dcx = ship.x - ARENA.cx;
    const dcy = ship.y - ARENA.cy;
    const dRing = Math.hypot(dcx, dcy);
    if (dRing > ARENA.ring) {
      const nx = dcx / dRing;
      const ny = dcy / dRing;
      ship.x = ARENA.cx + nx * ARENA.ring;
      ship.y = ARENA.cy + ny * ARENA.ring;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot > 0) {
        ship.vx -= 1.6 * dot * nx;
        ship.vy -= 1.6 * dot * ny;
      }
    }
    // The star burns.
    if (dRing < ARENA.starRadius + SHIP.radius - 4) {
      burst(world, ship.x, ship.y, COLORS.starGlow, 20, 260);
      damageShip(world);
    }
    if (input) {
      ship.angle = Math.atan2(input.mouse.y - ship.y, input.mouse.x - ship.x);
      ship.fireTimer -= dt;
      if (input.firing() && ship.fireTimer <= 0) fireShip(world, input.mouse.x, input.mouse.y);
    }
    if (ship.invuln > 0) ship.invuln -= dt;
    if (ship.rapid > 0) ship.rapid -= dt;
    if (ship.spread > 0) ship.spread -= dt;
  } else {
    ship.respawn -= dt;
    if (ship.respawn <= 0 && world.lives > 0) {
      world.ship = freshShip();
      world.ship.invuln = SHIP.respawnInvuln;
      world.ship.x = ARENA.cx;
      world.ship.y = ARENA.cy + 190;
      world.ebullets = [];
    }
  }

  // --- player bullets: bend around the star, die on the ring's far side ---
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    applyGravity(b, ARENA.bulletGravity, dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    const dStar = Math.hypot(b.x - ARENA.cx, b.y - ARENA.cy);
    if (b.life <= 0 || dStar < ARENA.starRadius || dStar > 620) {
      if (dStar < ARENA.starRadius) burst(world, b.x, b.y, COLORS.starGlow, 5, 120);
      world.bullets.splice(i, 1);
    }
  }

  // --- enemies ---
  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const e = world.enemies[i];
    e.t += dt;
    e.angle += e.spin * dt;
    applyGravity(e, ARENA.enemyGravity, dt);
    if (e.type === 'drifter' || e.type === 'mini') {
      const a = angleTo(e.x, e.y, ship.x, ship.y);
      const wobble = Math.sin(e.t * 3) * 0.35;
      e.vx += Math.cos(a + wobble) * e.speed * 1.6 * dt;
      e.vy += Math.sin(a + wobble) * e.speed * 1.6 * dt;
    } else if (e.type === 'spinner') {
      e.orbitA += (e.speed / Math.max(120, e.orbitR)) * dt * 0.9;
      const tx = ARENA.cx + Math.cos(e.orbitA) * e.orbitR;
      const ty = ARENA.cy + Math.sin(e.orbitA) * e.orbitR;
      e.vx += (tx - e.x) * 2.2 * dt;
      e.vy += (ty - e.y) * 2.2 * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && ship.alive) {
        const base = angleTo(e.x, e.y, ship.x, ship.y);
        for (const off of [-0.22, 0, 0.22]) {
          world.ebullets.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(base + off) * 210,
            vy: Math.sin(base + off) * 210,
            r: 5,
            grazed: false,
          });
        }
        e.fireTimer = range(world.rng, 1.8, 2.6);
        world.events.push('enemyShoot');
      }
    } else if (e.type === 'splitter') {
      const a = angleTo(e.x, e.y, ship.x, ship.y);
      e.vx += Math.cos(a) * e.speed * 1.1 * dt;
      e.vy += Math.sin(a) * e.speed * 1.1 * dt;
    } else if (e.type === 'comet') {
      // Comets fly straight; the star's pull is the only curve they get.
    }
    // Drag keeps enemy speeds near their design speed.
    const sp = Math.hypot(e.vx, e.vy);
    const cap = e.speed * 1.9;
    if (sp > cap) {
      e.vx = (e.vx / sp) * cap;
      e.vy = (e.vy / sp) * cap;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    // The star burns enemies too.
    if (Math.hypot(e.x - ARENA.cx, e.y - ARENA.cy) < ARENA.starRadius) {
      burst(world, e.x, e.y, COLORS.starGlow, 10, 180);
      world.enemies.splice(i, 1);
    }
  }

  // --- enemy bullets: drift, graze, hit ---
  for (let i = world.ebullets.length - 1; i >= 0; i -= 1) {
    const b = world.ebullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const dShip = ship.alive ? Math.hypot(b.x - ship.x, b.y - ship.y) : 9999;
    if (!b.grazed && ship.alive && dShip < SHIP.radius + 26 && dShip > SHIP.radius + b.r) {
      b.grazed = true;
      world.score += SCORE.graze * world.mult;
      addFloater(world, ship.x, ship.y - 26, `GRAZE +${SCORE.graze * world.mult}`, COLORS.dim);
      world.events.push('graze');
    }
    if (ship.alive && dShip < SHIP.radius + b.r) {
      world.ebullets.splice(i, 1);
      damageShip(world);
      continue;
    }
    if (Math.hypot(b.x - ARENA.cx, b.y - ARENA.cy) > 640) world.ebullets.splice(i, 1);
  }

  // --- bullet vs enemy ---
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    let consumed = false;
    for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
      const e = world.enemies[j];
      if (dist2(b.x, b.y, e.x, e.y) < (b.r + e.radius) * (b.r + e.radius)) {
        e.hp -= 1;
        burst(world, b.x, b.y, e.color, 6, 160);
        world.bullets.splice(i, 1);
        consumed = true;
        if (e.hp <= 0) killEnemy(world, e, j, true);
        break;
      }
    }
    if (consumed) continue;
  }

  // --- enemy vs ship ---
  if (ship.alive) {
    for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
      const e = world.enemies[j];
      if (dist2(ship.x, ship.y, e.x, e.y) < (SHIP.radius + e.radius - 2) * (SHIP.radius + e.radius - 2)) {
        if (e.type === 'comet') killEnemy(world, e, j, false);
        damageShip(world);
        break;
      }
    }
  }

  // --- power-ups: drift, magnetise, collect ---
  for (let i = world.powerups.length - 1; i >= 0; i -= 1) {
    const p = world.powerups[i];
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    if (ship.alive) {
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < 110) {
        const pull = 260 * dt;
        p.x += ((ship.x - p.x) / d) * pull;
        p.y += ((ship.y - p.y) / d) * pull;
      }
      if (d < SHIP.radius + 18) {
        if (p.kind === 'shield') ship.shield = true;
        if (p.kind === 'rapid') ship.rapid = POWERUPS.rapid.duration;
        if (p.kind === 'spread') ship.spread = POWERUPS.spread.duration;
        addFloater(world, ship.x, ship.y - 30, POWERUPS[p.kind].label, POWERUPS[p.kind].color);
        world.events.push('pickup');
        world.powerups.splice(i, 1);
        continue;
      }
    }
    if (p.t > 9) world.powerups.splice(i, 1);
  }

  updateParticles(world, dt);
  updateFloaters(world, dt);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);
}

function updateParticles(world, dt) {
  for (let i = world.parts.length - 1; i >= 0; i -= 1) {
    const p = world.parts[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) world.parts.splice(i, 1);
  }
}

function updateFloaters(world, dt) {
  for (let i = world.floaters.length - 1; i >= 0; i -= 1) {
    const f = world.floaters[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}
