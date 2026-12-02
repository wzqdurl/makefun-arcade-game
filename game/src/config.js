// NOVA DRIFT — tuning constants. One place holds every number the game
// balances on, so a tweak here retunes the whole arcade without touching
// the rules in world.js or the drawing in render.js.
export const VIEW = { width: 1280, height: 720 };

// The arena is a ring around the gravity star at the centre of the screen.
export const ARENA = {
  cx: 640,
  cy: 360,
  ring: 332, // ship bounces off this circle; enemies fly in over it
  starRadius: 46, // touching the star burns the ship
  gravity: 26000, // pull strength of the star (px^3 / s^2, inverse-square)
  shipGravity: 0.35, // how much of that pull the ship feels
  bulletGravity: 1.0, // bullets bend visibly around the star: slingshot shots
  enemyGravity: 0.15,
};

export const SHIP = {
  radius: 14,
  thrust: 620, // px / s^2
  maxSpeed: 340,
  drag: 0.9, // velocity kept per second while coasting (exponential)
  fireCooldown: 0.16,
  rapidCooldown: 0.08,
  bulletSpeed: 640,
  bulletRadius: 4,
  bulletLife: 1.6,
  respawnInvuln: 2.5,
  startLives: 3,
};

export const COLORS = {
  ship: '#3df2ff',
  shipFlame: '#ff9a3d',
  bullet: '#bff6ff',
  starCore: '#fff3c4',
  starGlow: '#ff9a3d',
  ring: '#2b3a6b',
  drifter: '#ff3d7f',
  spinner: '#b78cff',
  splitter: '#ffb02e',
  mini: '#ff7a3d',
  comet: '#7dff5e',
  ebullet: '#ff5e7a',
  shield: '#3df2ff',
  rapid: '#ffe14d',
  spread: '#7dff5e',
  text: '#e8f4ff',
  dim: '#8fa8c8',
};

export const ENEMIES = {
  drifter: { hp: 1, radius: 16, speed: 135, score: 100, color: COLORS.drifter },
  spinner: { hp: 2, radius: 18, speed: 70, score: 150, color: COLORS.spinner },
  splitter: { hp: 2, radius: 22, speed: 95, score: 150, color: COLORS.splitter },
  mini: { hp: 1, radius: 10, speed: 210, score: 50, color: COLORS.mini },
  comet: { hp: 1, radius: 13, speed: 265, score: 250, color: COLORS.comet },
};

// Which enemy types a wave may spawn, and how the mix shifts as waves rise.
export function waveMix(wave) {
  const mix = ['drifter', 'drifter', 'drifter'];
  if (wave >= 2) mix.push('spinner', 'spinner');
  if (wave >= 3) mix.push('splitter', 'splitter');
  if (wave >= 4) mix.push('comet');
  if (wave >= 6) mix.push('spinner', 'comet');
  if (wave >= 8) mix.push('splitter', 'comet');
  return mix;
}

export function waveCount(wave) {
  return 4 + wave * 2;
}

export function waveSpeedMul(wave) {
  return 1 + Math.min(0.9, (wave - 1) * 0.07);
}

export const COMBO = {
  window: 3.0, // seconds a kill keeps the combo alive
  perKill: 1,
  step: 4, // every 4 combo the multiplier climbs
  maxMult: 6,
};

export const SCORE = {
  graze: 25,
  waveClear: 500,
  waveClearPerWave: 100,
  powerupDropChance: 0.16,
};

export const POWERUPS = {
  shield: { duration: 0, label: 'SHIELD', color: COLORS.shield },
  rapid: { duration: 8, label: 'RAPID FIRE', color: COLORS.rapid },
  spread: { duration: 8, label: 'SPREAD SHOT', color: COLORS.spread },
};
