// Keyboard + mouse input for LENTERA. Movement is WASD or the arrow keys;
// the mouse aims and fires (hold the button, or hold Space). A finger
// drag on a touch screen moves the keeper toward the finger and fires.
// Actions (confirm / pause / restart) are consumed once per frame, so a
// held key never double-triggers a screen change.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};

/** Read a client pixel into logical playfield coordinates. */
function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / 1280, rect.height / 720);
  const offsetX = (rect.width - 1280 * scale) / 2;
  const offsetY = (rect.height - 720 * scale) / 2;
  return {
    x: (clientX - rect.left - offsetX) / scale,
    y: (clientY - rect.top - offsetY) / scale,
  };
}

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  const mouse = { x: 640, y: 240, down: false };
  const touch = { active: false, x: 640, y: 360 };

  function onKeyDown(event) {
    if (MOVE_KEYS[event.code] !== undefined) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      queued |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      queued |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      queued |= ACTION_RESTART;
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointerMove(event) {
    const point = toLogical(canvas, event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    if (event.pointerType === 'touch') {
      touch.x = point.x;
      touch.y = point.y;
    }
  }

  function onPointerDown(event) {
    const point = toLogical(canvas, event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
    if (event.pointerType === 'touch') {
      touch.active = true;
      touch.x = point.x;
      touch.y = point.y;
    } else {
      queued |= ACTION_CONFIRM;
    }
    event.preventDefault();
  }

  function onPointerUp() {
    mouse.down = false;
    touch.active = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** -1/0/1 on each axis from the held movement keys. */
    moveVector() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const step = MOVE_KEYS[code];
        if (step !== undefined) {
          x += step[0];
          y += step[1];
        }
      }
      return { x, y };
    },
    /** Where the keeper is aiming, in playfield coordinates. */
    aim() {
      return { x: mouse.x, y: mouse.y };
    },
    /** True while the fire button or Space is held. */
    firing() {
      return mouse.down || held.has('Space');
    },
    /** True while a finger drags: the keeper follows the finger. */
    touchDrag() {
      return touch.active ? { x: touch.x, y: touch.y } : null;
    },
    /** The actions queued since the last call, then cleared. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}
