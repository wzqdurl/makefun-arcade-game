// NOVA DRIFT — boot and main loop. One screen state at a time (title,
// play, pause, over), a fixed-step world update, and the wiring between
// input, sound and rendering. With ?shot=start|play|end&seed=N the page
// stages one deterministic scene and draws a single frame for a screenshot
// instead of running the loop.
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { mulberry32 } from './random.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, startGame, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

const sound = new SoundEngine();
const input = new Input(canvas);
let screen = 'title';
let world = createWorld(mulberry32(seed));
startGame(world);

function playEventSounds(events) {
  for (const e of events) {
    if (e === 'shoot') sound.shoot();
    else if (e === 'kill') sound.kill();
    else if (e === 'hit') sound.hit();
    else if (e === 'shieldBreak') sound.hit();
    else if (e === 'pickup') sound.pickup();
    else if (e === 'graze') sound.graze();
    else if (e === 'enemyShoot') sound.enemyShoot();
    else if (e === 'wave') sound.waveStart();
    else if (e === 'clear') sound.waveClear();
    else if (e === 'gameover') sound.gameOver();
  }
}

function beginPlay() {
  sound.ensure();
  sound.startMusic();
  startGame(world);
  screen = 'play';
}

if (shot) {
  // Screenshot mode: stage the scene, draw one frame, and stop. The frame
  // is a real render of the game's own code at a fixed seed.
  const staged = stageShot(shot, mulberry32(seed));
  world = staged.world;
  screen = staged.screen;
  drawGame(ctx, world, screen);
  window.__novaReady = true;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    sound.update();

    if (input.wasPressed('KeyM')) sound.setMuted(!sound.muted);
    if (screen === 'title') {
      // Attract mode: the world plays itself behind the title.
      world.god = true;
      stepWorld(world, null, dt);
      if (world.phase === 'clear' && world.wave >= 2) startGame(world);
      if (input.wasPressed('Enter', 'Space') || input.mouse.down) beginPlay();
    } else if (screen === 'play') {
      if (input.wasPressed('KeyP', 'Escape')) {
        screen = 'pause';
      } else {
        stepWorld(world, input, dt);
        playEventSounds(world.events);
        if (world.over) {
          screen = 'over';
          sound.stopMusic();
        }
      }
    } else if (screen === 'pause') {
      if (input.wasPressed('KeyP', 'Escape', 'Enter')) screen = 'play';
    } else if (screen === 'over') {
      if (input.wasPressed('KeyR', 'Enter', 'Space')) beginPlay();
    }

    drawGame(ctx, world, screen);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__novaReady = true;
}
