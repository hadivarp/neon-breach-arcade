// Boot and the loop. The simulation runs on a fixed 120 Hz step with an accumulator, so the
// game plays identically on any monitor; drawing happens once per animation frame.

import { VIEW, ARENA, FOES, TOLERANCE } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createGame } from './game.js';
import { createRenderer } from './render.js';

const STEP = 1 / 120;
const MAX_STEPS = 6;

const canvas = document.getElementById('screen');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const c = canvas.getContext('2d', { alpha: false });

const input = createInput(canvas);
const audio = createAudio();
const game = createGame(audio, input);
const render = createRenderer(c);

// No sound until the player has touched something: the page never autoplays.
input.onFirstGesture(() => audio.start());

// The game's public surface: the capture tool in tools/ drives these to stage the screenshots,
// and they are handy from the browser console while play-testing. Nothing here runs on its own.
window.NEON = { game, audio, input, config: { VIEW, ARENA, FOES, TOLERANCE } };

let last = performance.now();
let carry = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!game.held) {
    carry += elapsed;
    let steps = 0;
    while (carry >= STEP && steps < MAX_STEPS) {
      game.update(STEP);
      carry -= STEP;
      steps++;
    }
    if (carry > STEP * MAX_STEPS) carry = 0;
    audio.setIntensity(game.state === 'playing' ? (game.run.bossActive ? 1 : 0.25 + game.run.wave * 0.06) : 0);
    audio.tick();
  }
  render(game, audio);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
