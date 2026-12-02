// Same-Frame Keyboard & Mouse Arcade Input Controller: WASD/Arrows 8-way thrust, 1280x800 mouse reticle aim,
// Left-Click rapid fire, Space/Right-Click Spark Dash, E/Q EMP Nova, R instant restart, and P frame-accurate pause.
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './config.js';

export const INPUT_BINDINGS_SPEC = {
  move: ['WASD', 'ArrowKeys'],
  aimAndFire: ['MouseMove', 'MouseLeft'],
  sparkDash: ['Space', 'MouseRight', 'Shift'],
  empNova: ['KeyE', 'KeyQ'],
  pauseAndStep: ['KeyP', 'Period'],
};

export function createInputController(canvas, onAudioUnlock) {
  const keysDown = new Set();
  const keysPressed = new Set();

  const pointer = {
    x: SCREEN_WIDTH * 0.5,
    y: SCREEN_HEIGHT * 0.35,
    leftDown: false,
    leftPressed: false,
    rightPressed: false,
    hasMoved: false,
  };

  function updateCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointer.x = ((clientX - rect.left) / rect.width) * SCREEN_WIDTH;
    pointer.y = ((clientY - rect.top) / rect.height) * SCREEN_HEIGHT;
    pointer.hasMoved = true;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      event.preventDefault();
    }
    if (!keysDown.has(code)) {
      keysPressed.add(code);
    }
    keysDown.add(code);
    if (onAudioUnlock) onAudioUnlock();
  });

  window.addEventListener('keyup', (event) => {
    keysDown.delete(event.code);
  });

  window.addEventListener('blur', () => {
    keysDown.clear();
    pointer.leftDown = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    updateCanvasCoords(event.clientX, event.clientY);
  });

  canvas.addEventListener('mousedown', (event) => {
    updateCanvasCoords(event.clientX, event.clientY);
    if (onAudioUnlock) onAudioUnlock();
    if (event.button === 0) {
      pointer.leftDown = true;
      pointer.leftPressed = true;
    } else if (event.button === 2) {
      pointer.rightPressed = true;
    }
  });

  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) {
      pointer.leftDown = false;
    }
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  return {
    pointer,
    getMoveVector() {
      let dx = 0;
      let dy = 0;
      if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) dx -= 1;
      if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) dx += 1;
      if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) dy -= 1;
      if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) dy += 1;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      return { dx, dy };
    },
    isFiring() {
      return pointer.leftDown || keysDown.has('KeyJ') || keysDown.has('Enter');
    },
    consumeDash() {
      const triggered =
        pointer.rightPressed ||
        keysPressed.has('Space') ||
        keysPressed.has('ShiftLeft') ||
        keysPressed.has('ShiftRight');
      return triggered;
    },
    consumeNova() {
      return keysPressed.has('KeyE') || keysPressed.has('KeyQ');
    },
    consumeStartOrClick() {
      return (
        pointer.leftPressed ||
        keysPressed.has('Space') ||
        keysPressed.has('Enter')
      );
    },
    consumeRestart() {
      return keysPressed.has('KeyR');
    },
    consumePause() {
      return keysPressed.has('KeyP') || keysPressed.has('Escape');
    },
    consumeStepFrame() {
      return keysPressed.has('Period');
    },
    consumeMute() {
      return keysPressed.has('KeyM');
    },
    consumeInsertCoin() {
      return keysPressed.has('KeyC');
    },
    endFrame() {
      keysPressed.clear();
      pointer.leftPressed = false;
      pointer.rightPressed = false;
    },
  };
}
