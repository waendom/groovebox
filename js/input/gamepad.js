// Standard Gamepad layout. Pairing is handled by the OS. Use positions, not
// vendor-specific labels. Read the current object each frame, never a cached pad.
// Standard face buttons are south, east, west, north. Labels never decide
// the action. The order here is also the press order for simultaneous chords.
const keys = ['select', 'b', 'a', 'up', 'down', 'left', 'right', 'start'];
const bit = Object.fromEntries(keys.map((key, i) => [key, 1 << i]));
const directions = bit.up | bit.down | bit.left | bit.right;
const source = Symbol('gamepad');

function labels(id) {
  // Order: OPTION, EDIT, SHIFT, PLAY.
  if (/nintendo|switch|pro controller|057e/i.test(id)) return ['X / R', 'Y / ZR', 'B / ZL', 'A / L'];
  if (/xbox|xinput|045e/i.test(id)) return ['Y / RB', 'X / RT', 'A / LT', 'B / LB'];
  if (/054c|playstation|dualshock|dualsense|sony/i.test(id)) return ['△ / R1', '□ / R2', '× / L2', '○ / L1'];
  return ['↑ / R1', '← / R2', '↓ / L2', '→ / L1'];
}

function stick(x = 0, y = 0, previous) {
  const horizontal = Math.abs(x) > Math.abs(y);
  const dir = horizontal ? (x < 0 ? bit.left : bit.right) : (y < 0 ? bit.up : bit.down);
  return Math.max(Math.abs(x), Math.abs(y)) >= (previous & dir ? .38 : .62) ? dir : 0;
}

function read(pad, previous) {
  const b = pad.buttons, a = pad.axes;
  let mask = 0;
  if (b[0]?.pressed || b[6]?.pressed) mask |= bit.select;
  if (b[1]?.pressed || b[4]?.pressed) mask |= bit.start;
  if (b[2]?.pressed || b[7]?.pressed) mask |= bit.a;
  if (b[3]?.pressed || b[5]?.pressed) mask |= bit.b;
  for (let i = 0; i < 4; i++) if (b[12+i]?.pressed) mask |= 1 << (3+i);
  // One direction source at a time. Never combine two sticks into a paste.
  if (!(mask & directions)) {
    const left = stick(a[0], a[1], previous), right = stick(a[2], a[3], previous);
    if (left && !(mask & (bit.select | bit.b))) mask |= left | bit.a;
    else if (right && !(mask & (bit.a | bit.b))) mask |= right | bit.select;
  }
  return mask;
}

export function gamepadInput(input, { status, gesture, minus = () => {}, plus = () => {} }) {
  if (typeof navigator.getGamepads !== 'function') return () => {};
  let index = -1, previous = 0, blocked = false, blurred = false;
  let scanAt = 0, unsupported = false;
  const middle = [false, false]; // the small buttons in the middle (minus, plus), which are no keys of the deck

  function change(i, down, silent = false) {
    const key = keys[i];
    if (down) input.press(key, source, silent);
    else input.release(key, source, silent);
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
      status('online', labels(pad.id));
    }
    const mask = read(pad, previous);
    if (blocked) { blocked = mask !== 0; return; }
    [minus, plus].forEach((act, i) => { const down = !!pad.buttons[8 + i]?.pressed; if (down && !middle[i]) { gesture(); act(); } middle[i] = down; });
    if (mask !== previous) {
      // Modifiers before directions and PLAY. Release in reverse order.
      // Switching from left stick to right with the same direction must
      // restart that arrow under the new modifier, including its repeat.
      const changingStick = ((mask ^ previous) & (bit.a | bit.select)) === (bit.a | bit.select);
      const rearm = changingStick ? mask & previous & directions : 0;
      const up = (previous & ~mask) | rearm;
      const down = (mask & ~previous) | rearm;
      previous = mask;
      for (let i = keys.length - 1; i >= 0; i--) {
        if (up & (1 << i)) change(i, false);
      }
      if (down) gesture();
      for (let i = 0; i < keys.length; i++) {
        // The stick edits directly, without first inserting a note.
        const implicit = keys[i] === 'a' && !pad.buttons[2]?.pressed && !pad.buttons[7]?.pressed;
        if (down & (1 << i)) change(i, true, implicit);
      }
    }
  };
}
