// NOVA DRIFT — the screenshot scenes behind ?shot=start|play|end. Each one
// plays the real rules forward from a fresh world for a fixed time, steered
// by a simple autopilot, so the frame is what a short game really looks
// like and the same seed always gives the same frame. The autopilot flies
// the ship, aims at the nearest enemy and fires; the end scene's pilot
// plays well for a while, then puts the controller down, so the game over
// it catches has a real score, real kills and a real best on the board.
import { ARENA, SHIP } from './config.js';
import { angleTo } from './random.js';
import { createWorld, startGame, stepWorld } from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 300;

// A fake input the autopilot drives: moveVector, firing, mouse and the
// pressed-set the world reads, all filled in from the world each step.
function fakeInput() {
  const input = {
    mouse: { x: 640, y: 200, down: false },
    _move: null,
    moveVector() {
      return this._move;
    },
    firing() {
      return this.mouse.down;
    },
  };
  return input;
}

// Steer away from the nearest threat, toward the nearest enemy otherwise;
// aim at the nearest enemy and fire when the shot can bend past the star.
function autopilot(world, input, mode) {
  const ship = world.ship;
  if (!ship.alive) {
    input._move = null;
    input.mouse.down = false;
    return;
  }
  if (mode === 'still') {
    // A player who put the controller down: no thrust, no fire. The ship
    // drifts, the star pulls it, and the enemies close in.
    input._move = null;
    input.mouse.down = false;
    return;
  }
  let threat = null;
  let threatD = Infinity;
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - ship.x, e.y - ship.y);
    if (d < threatD) {
      threatD = d;
      threat = e;
    }
  }
  let mx = 0;
  let my = 0;
  let bulletThreat = null;
  let bulletD = Infinity;
  for (const b of world.ebullets) {
    const d = Math.hypot(b.x - ship.x, b.y - ship.y);
    if (d < bulletD) {
      bulletD = d;
      bulletThreat = b;
    }
  }
  if (threat && threatD < 170) {
    const a = angleTo(threat.x, threat.y, ship.x, ship.y);
    mx += Math.cos(a);
    my += Math.sin(a);
  }
  if (bulletThreat && bulletD < 130) {
    const a = angleTo(bulletThreat.x, bulletThreat.y, ship.x, ship.y);
    mx += Math.cos(a) * 0.8;
    my += Math.sin(a) * 0.8;
  }
  // Keep off the star and inside the ring.
  const dStar = Math.hypot(ship.x - ARENA.cx, ship.y - ARENA.cy);
  if (dStar < ARENA.starRadius + 90) {
    const a = angleTo(ARENA.cx, ARENA.cy, ship.x, ship.y);
    mx += Math.cos(a) * 1.2;
    my += Math.sin(a) * 1.2;
  }
  if (dStar > ARENA.ring - 40) {
    const a = angleTo(ship.x, ship.y, ARENA.cx, ARENA.cy);
    mx += Math.cos(a);
    my += Math.sin(a);
  }
  if (!threat || threatD > 260) {
    // No close threat: drift toward the middle of the action.
    const a = angleTo(ship.x, ship.y, ARENA.cx, ARENA.cy - 60);
    mx += Math.cos(a) * 0.3;
    my += Math.sin(a) * 0.3;
  }
  const len = Math.hypot(mx, my);
  input._move = len > 0.2 ? { x: mx / len, y: my / len } : null;
  if (threat) {
    input.mouse.x = threat.x;
    input.mouse.y = threat.y;
    input.mouse.down = true;
  } else {
    input.mouse.down = false;
  }
}

// Run the world forward `seconds` at a fixed step with the autopilot.
function playForward(world, seconds, mode) {
  const input = fakeInput();
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    autopilot(world, input, mode);
    stepWorld(world, input, STEP);
    if (world.over) break;
  }
  return { world, input };
}

// Keep stepping until the frame is busy — mid-wave, enemies on screen and
// shots in the air — or the extra time runs out.
function waitForBusyFrame(world, input, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.phase === 'fighting' && world.enemies.length >= 5 && world.bullets.length >= 1) return;
    if (world.over) return;
    autopilot(world, input, 'skilled');
    stepWorld(world, input, STEP);
  }
}

/**
 * Set the game up for the named scene (start, play or end; any other name
 * is start) and return the screen to draw over it. The title scene runs in
 * attract mode: the ship flies and shoots but cannot die.
 */
export function stageShot(name, rng) {
  const world = createWorld(rng);
  startGame(world);
  if (name !== 'play' && name !== 'end') {
    world.god = true;
    playForward(world, START_SECONDS, 'skilled');
    return { screen: 'title', world };
  }
  if (name === 'play') {
    const { input } = playForward(world, PLAY_SECONDS, 'skilled');
    // Do not catch a wave banner or an empty ring: wait for a busy frame.
    waitForBusyFrame(world, input, 15);
    return { screen: 'play', world };
  }
  // end: a skilled pilot builds a real score, then puts the controller
  // down — the ship drifts, the enemies close in, and the game ends with
  // kills and a best score on the board, as a real game over would.
  playForward(world, 20, 'skilled');
  playForward(world, END_LIMIT_SECONDS, 'still');
  return { screen: 'over', world };
}

export { SHIP };
