// Keyboard and mouse: what the player is pressing, and the one-shot actions
// (confirm, pause, restart) the screens consume. One file, one job: input only.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

/** Listen on the window and the canvas; call takeActions() once a frame. */
export function createInput(canvas) {
  const keys = new Set();
  const pointer = { x: 0, y: 0, down: false, clicked: false };
  let actions = 0;

  const keyFor = (code) => code;
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(keyFor(event.code));
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (event) => keys.delete(keyFor(event.code)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.down = true;
    pointer.clicked = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  return {
    /** Keys held right now, as a Set of event.code strings. */
    keys,
    /** The pointer in canvas pixels, and whether it is held or was just clicked. */
    pointer,
    /** Take and clear the one-shot actions queued since the last frame. */
    takeActions() {
      const taken = actions;
      actions = 0;
      const clicked = pointer.clicked;
      pointer.clicked = false;
      return { actions: taken, clicked };
    },
  };
}

/**
 * The player's driving controls from the keys: throttle -1..1, steer -1..1,
 * drift on Space/Shift. The mouse steers toward the pointer while held —
 * computed by the race, which knows where the car is.
 */
export function readKeys(input) {
  const k = input.keys;
  const up = k.has('ArrowUp') || k.has('KeyW');
  const down = k.has('ArrowDown') || k.has('KeyS');
  const left = k.has('ArrowLeft') || k.has('KeyA');
  const right = k.has('ArrowRight') || k.has('KeyD');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    drift: k.has('Space') || k.has('ShiftLeft') || k.has('ShiftRight'),
    hasKeys: up || down || left || right,
  };
}
