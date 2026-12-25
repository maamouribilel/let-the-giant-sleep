// Keyboard and mouse. Held keys are read each frame; single presses are queued and taken once, so a
// quick tap between two frames is never lost. The mouse looks around once the page has caught it.
const HELD = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sail: ['Space'],
  soft: ['ShiftLeft', 'ShiftRight'],
  hum: ['KeyF'],
};
const PRESSED = {
  KeyE: 'use', Enter: 'use', Space: 'jump', KeyM: 'map', Tab: 'map', KeyL: 'logbook', KeyQ: 'whistle', KeyB: 'bell', Escape: 'pause', KeyP: 'pause', KeyN: 'sound', KeyR: 'route', Digit1: 'quiet', Digit2: 'quick', Digit3: 'ride', ShiftLeft: 'hop', ShiftRight: 'hop',
};

export function createInput(canvas) {
  const down = new Set();
  const queue = new Set();
  const look = { x: 0, y: 0, wheel: 0 };
  const pointer = { x: 0, y: 0, clicked: false, down: false, dragX: 0, dragY: 0 };
  let caught = false;
  let anyKey = false;

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    anyKey = true;
    if (!event.repeat && PRESSED[event.code]) queue.add(PRESSED[event.code]);
    down.add(event.code);
    if (event.code === 'Space' || event.code === 'Tab' || event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => down.delete(event.code));
  window.addEventListener('blur', () => down.clear());

  canvas.addEventListener('mousedown', (event) => {
    anyKey = true;
    pointer.clicked = true;
    pointer.down = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  window.addEventListener('mouseup', () => { pointer.down = false; });
  window.addEventListener('mousemove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (caught || pointer.down) {
      look.x += event.movementX;
      look.y += event.movementY;
      pointer.dragX += event.movementX;
      pointer.dragY += event.movementY;
    }
  });
  window.addEventListener('wheel', (event) => { look.wheel += Math.sign(event.deltaY); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { caught = document.pointerLockElement === canvas; });

  return {
    pointer,
    get caught() { return caught; },
    held: (name) => HELD[name].some((code) => down.has(code)),
    axis: (minus, plus) => (HELD[plus].some((c) => down.has(c)) ? 1 : 0) - (HELD[minus].some((c) => down.has(c)) ? 1 : 0),
    /** Whether this was pressed since it was last asked about. */
    take(name) {
      return queue.delete(name);
    },
    takeAny() {
      const was = anyKey;
      anyKey = false;
      return was;
    },
    takeLook() {
      const out = { x: look.x, y: look.y, wheel: look.wheel };
      look.x = 0;
      look.y = 0;
      look.wheel = 0;
      return out;
    },
    takeClick() {
      const was = pointer.clicked;
      pointer.clicked = false;
      return was;
    },
    /** Forget single presses nobody wanted, at the end of a frame. */
    settle() {
      queue.clear();
      pointer.clicked = false;
      pointer.dragX = 0;
      pointer.dragY = 0;
      anyKey = false;
    },
    catchPointer() {
      // Refused without a click, or in some embedded pages: dragging still looks around then.
      if (!caught && canvas.requestPointerLock) Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    },
    freePointer() {
      if (caught) document.exitPointerLock();
    },
  };
}
