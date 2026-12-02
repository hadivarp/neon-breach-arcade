// Keyboard and mouse, read once per frame. The rest of the game asks this module questions and
// never touches an event listener, so pausing, screenshots and replays all behave the same.

import { VIEW } from './config.js';

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: VIEW.w / 2, y: VIEW.h / 2, down: false, clicked: false, moved: false };
  let firstGesture = null;

  const gesture = () => {
    if (firstGesture) {
      const fn = firstGesture;
      firstGesture = null;
      fn();
    }
  };

  const toLocal = (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * VIEW.w;
    mouse.y = ((event.clientY - box.top) / box.height) * VIEW.h;
    mouse.moved = true;
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    // Space and the arrows scroll a page; this one is a cabinet, not a document.
    if (event.code === 'Space' || event.code.startsWith('Arrow') || event.code === 'Tab') event.preventDefault();
    held.add(event.code);
    pressed.add(event.code);
    gesture();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.down = false;
  });

  canvas.addEventListener('mousemove', toLocal);
  canvas.addEventListener('mousedown', (event) => {
    toLocal(event);
    if (event.button === 0) {
      mouse.down = true;
      mouse.clicked = true;
    }
    gesture();
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    /** Held this frame. */
    down: (code) => held.has(code),
    /** Pressed since the last `endFrame()`; the edge, not the level. */
    tapped: (code) => pressed.has(code),
    /** The move axis as a unit-ish vector, diagonals normalised. */
    axis() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir === 'up') y -= 1;
        else if (dir === 'down') y += 1;
        else if (dir === 'left') x -= 1;
        else if (dir === 'right') x += 1;
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    /** Run `fn` on the first key or click of the session: where audio is allowed to start. */
    onFirstGesture(fn) {
      firstGesture = fn;
    },
    /** Clears the one-frame edges. Called at the very end of the frame. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
      mouse.moved = false;
    },
    /** Screenshot and replay hook: pretend a key is held. */
    forceHold(code, on) {
      if (on) held.add(code);
      else held.delete(code);
    },
    /** Screenshot and replay hook: pretend a key was pressed this frame. */
    forceTap(code) {
      pressed.add(code);
    },
  };
}
