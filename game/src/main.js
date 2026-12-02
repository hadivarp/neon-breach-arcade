// Boot and the loop. The simulation runs on a fixed 120 Hz step with an accumulator, so the
// game plays identically on any monitor; drawing happens once per animation frame.

import { VIEW } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createGame } from './game.js';
import { createRenderer } from './render.js';
import { applyShotScene } from './shots.js';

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

// Exposed for the headless capture script and for play-testing from the console.
window.NEON = { game, audio, input };

// ?shot=<name> stages one deterministic scene and holds it, for capturing the entry's stills.
const frozen = applyShotScene(game, new URLSearchParams(location.search));

let last = performance.now();
let carry = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!frozen) {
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
