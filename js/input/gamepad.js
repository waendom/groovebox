// Standard Gamepad layout. Pairing is handled by the OS. Use positions, not
// vendor-specific labels. Read the current object each frame, never a cached pad.
const deck = { select: 4, b: 1, a: 0, up: 12, down: 13, left: 14, right: 15, start: 9 };
const buttons = { ...deck, rec: 2, reh: 3, minus: 6, plus: 7, help: 10, menu: 11 };
const digital = Object.keys(buttons);
const keys = [...digital, 'prev', 'next', 'note'];
const bit = Object.fromEntries(keys.map((key, i) => [key, 1 << i]));
const directions = bit.up | bit.down | bit.left | bit.right;
const piano = bit.prev | bit.next;
const source = Symbol('gamepad');

function read(pad, previous) {
  const b = pad.buttons, a = pad.axes;
  let mask = b[8]?.pressed ? bit.select : 0;
  for (const key of digital) {
    if (b[buttons[key]]?.pressed) mask |= bit[key];
  }
  // Hysteresis avoids repeated steps near the threshold. D-pad wins over
  // the stick. Choose one direction at a time on the tracker grid.
  const threshold = dir => previous & dir ? 0.38 : 0.62;
  if (!(mask & directions)) {
    const x = a[0] || 0, y = a[1] || 0;
    const dir = Math.abs(x) > Math.abs(y) ? (x < 0 ? bit.left : bit.right) : (y < 0 ? bit.up : bit.down);
    if (Math.max(Math.abs(x), Math.abs(y)) >= threshold(dir)) mask |= dir;
  }
  if (b[5]?.pressed) mask |= bit.note;
  if (a[2] <= -threshold(bit.prev)) mask |= bit.prev;
  if (a[2] >= threshold(bit.next)) mask |= bit.next;
  return mask;
}

export function gamepadInput(input, { action, status, gesture }) {
  if (typeof navigator.getGamepads !== 'function') return () => {};
  let index = -1, previous = 0, blocked = false, blurred = false;
  let scanAt = 0, repeatAt = 0, unsupported = false;

  function change(i, down, cancel = false) {
    const key = keys[i];
    if (!(key in deck)) action(key, down);
    else if (down) input.press(key, source);
    else input.release(key, source, cancel);
  }
  function reset() {
    for (let i = keys.length - 1; i >= 0; i--) {
      if (previous & (1 << i)) change(i, false, true);
    }
    previous = 0;
    blocked = true; // require neutral after a focus change or disconnect
    scanAt = 0;
  }
  function disconnect() {
    reset();
    index = -1;
    status('offline');
  }
  window.addEventListener('gamepadconnected', () => { scanAt = 0; });
  window.addEventListener('gamepaddisconnected', e => {
    if (e.gamepad.index === index) disconnect();
  });
  window.addEventListener('blur', () => { blurred = true; reset(); });
  window.addEventListener('focus', () => { blurred = false; scanAt = 0; });
  window.addEventListener('pagehide', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });

  return function poll(now) {
    if (blurred || document.hidden || now < scanAt) return;
    if (document.activeElement?.matches('input, textarea, [contenteditable=true]')) {
      if (!blocked) reset();
      return;
    }
    let pads;
    try { pads = navigator.getGamepads(); }
    catch {
      // A permissions policy can disable the API. Touch and keyboard stay live.
      if (index >= 0) disconnect();
      scanAt = now + 3000;
      return;
    }
    let pad = pads[index];
    if (!pad?.connected || pad.mapping !== 'standard') {
      if (index >= 0) disconnect();
      pad = pads.find(p => p?.connected && p.mapping === 'standard');
      if (!pad) {
        const unknown = pads.some(p => p?.connected);
        if (unknown && !unsupported) status('unknown');
        unsupported = unknown;
        scanAt = now + 500;
        return;
      }
      unsupported = false;
      index = pad.index;
      status('online');
    }
    const mask = read(pad, previous);
    if (blocked) { blocked = mask !== 0; return; }
    if (mask !== previous) {
      // Modifiers before directions and PLAY. Release in reverse order.
      const old = previous;
      previous = mask;
      for (let i = keys.length - 1; i >= 0; i--) {
        if ((old & ~mask) & (1 << i)) change(i, false);
      }
      if (mask & ~old) gesture();
      for (let i = 0; i < keys.length; i++) {
        if ((mask & ~old) & (1 << i)) {
          change(i, true);
          if (bit[keys[i]] & piano) repeatAt = now + 350;
        }
      }
    }
    if (now >= repeatAt && (mask & piano)) {
      action(mask & bit.prev ? 'prev' : 'next', true);
      repeatAt = now + 110;
    }
  };
}
