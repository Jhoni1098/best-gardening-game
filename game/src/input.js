// Keyboard and pointer input. Held keys steer the gardener; one-shot presses (start,
// pause, seed choice, shop, sell) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. Clicks are
// queued with their logical playfield coordinates (the renderer scales the canvas).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOP = 4;
export const ACTION_SELL = 8;
export const ACTION_CYCLE_SEED = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SEED_KEYS = { Digit1: 'pea', Digit2: 'lettuce', Digit3: 'tomato', Digit4: 'sunflower', Digit5: 'pumpkin', Digit6: 'carrot' };

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let seedPick = null;
  const clicks = [];
  const mouse = { x: 0, y: 0, inside: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return { x: (event.clientX - rect.left - ox) / scale, y: (event.clientY - rect.top - oy) / scale };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyB') {
      if (!event.repeat) actions |= ACTION_SHOP;
    } else if (event.code === 'KeyV') {
      // V sells the harvest basket (S is already the down-steer key).
      if (!event.repeat) actions |= ACTION_SELL;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_CYCLE_SEED;
    } else if (SEED_KEYS[event.code]) {
      if (!event.repeat) seedPick = SEED_KEYS[event.code];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    // A click is its own action (bed, shop row, basket): it must NOT also raise
    // ACTION_CONFIRM, or the bed under the gardener would be acted on twice.
    const p = toLogical(event);
    clicks.push(p);
  });

  return {
    /** Steering direction, each axis -1, 0 or 1. */
    direction() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A seed key (1-6) pressed since the last call, or null. */
    takeSeedPick() {
      const pick = seedPick;
      seedPick = null;
      return pick;
    },
    /** Clicks since the last call, in logical playfield coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    mouse,
  };
}
