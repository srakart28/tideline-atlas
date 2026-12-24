// Keyboard + mouse input. Keys are tracked as a set; one-shot actions are
// queued so the main loop can consume them exactly once per frame.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const queue = [];
  const input = {
    keys,
    mouse: { x: 0, y: 0, down: false },
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      return { x, y, sprint: keys.has('shift') };
    },
    drain() {
      const out = queue.splice(0, queue.length);
      return out;
    },
  };

  const ACTION_KEYS = {
    e: 'interact',
    m: 'map',
    tab: 'map',
    p: 'pause',
    escape: 'pause',
    n: 'mute',
    r: 'restart',
    ' ': 'ping',
    enter: 'confirm',
  };

  window.addEventListener('keydown', (ev) => {
    const key = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(key)) {
      ev.preventDefault();
    }
    if (hooks.onFirstGesture) hooks.onFirstGesture();
    if (!keys.has(key) && ACTION_KEYS[key]) queue.push(ACTION_KEYS[key]);
    keys.add(key);
  });

  window.addEventListener('keyup', (ev) => {
    keys.delete(ev.key.toLowerCase());
  });

  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
  });

  canvas.addEventListener('pointerdown', (ev) => {
    if (hooks.onFirstGesture) hooks.onFirstGesture();
    input.mouse.down = true;
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    if (hooks.onClick) hooks.onClick(x, y);
  });

  canvas.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });

  return input;
}
