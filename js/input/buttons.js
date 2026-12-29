// Eight buttons, M8 key logic. Internally the keys are a, b, select, start; on the controls they
// read EDIT (a), OPTION (b), SELECT (= M8 SHIFT) and START (= M8 PLAY). Hints show A as EDIT, B as OPT.
//   arrows                 move         cursor (auto-repeat)
//   SELECT + arrow         nav          change view
//   A                      a            insert / confirm      A twice: aDouble (new unused)
//   A released             aUp          tap: true when A was pressed alone (switches act on this)
//   A + arrow              edit         change value (left/right fine, up/down coarse)
//   B + arrow              opt          jumps (track, chain, phrase, instrument, 16 rows)
//   A + B (either order)   del          delete / cut (the bridge between OPTION and EDIT presses both)
//   A + B held + arrow     erase        move, then delete there: deletes along the way
//   B alone                b            leave a sub-view, copy in selection mode
//   SELECT + B             selToggle    selection mode on/off
//   SELECT + B, then A     clone        (twice A: deepClone)
//   SELECT + A             paste
//   START                  play         SELECT+START playSong, B+START solo, LEFT+START cue,
//                                       A+START preview, B+SELECT mute, B+SELECT+START clearMS
// No key does anything because it was held long: holding only repeats arrows.
import { setKeyDown } from '../ui/deck.js';

const DIRS = ['up', 'down', 'left', 'right'];
// computer keyboard, by key position (e.code): left Shift = SHIFT, the key labelled Y on QWERTZ
// (Z on QWERTY) = OPTION, X = EDIT, Space = PLAY, arrows = arrows
const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyX: 'a', KeyZ: 'b', ShiftLeft: 'select', Space: 'start',
};
const DOUBLE_MS = 320;

// SHIFT, EDIT, OPTION: onMods(held, tapped) hears every press and release of them (tapped: the key
// released without taking part in anything), so the cursor can show them
const MODS = new Set(['select', 'a', 'b']);

export function createInput(deckEl, emit, onGesture, onMods = () => {}) {
  const held = new Set();
  const used = {};
  let selByShift = false;
  let lastKey = null;
  let lastATime = 0;
  let cloneTimer = null;
  let cloneTaps = 0;
  let repeat = null;

  const stopRepeat = () => { if (repeat) { clearTimeout(repeat.t1); clearInterval(repeat.t2); repeat = null; } };

  function dirEvent(dir) {
    if (held.has('select') && !held.has('b')) { used.select = true; return { type: 'nav', dir }; }
    if (held.has('a') && held.has('b')) { used.a = true; used.b = true; return { type: 'erase', dir }; }
    if (held.has('a')) { used.a = true; return { type: 'edit', dir }; }
    if (held.has('b')) { used.b = true; return { type: 'opt', dir }; }
    return { type: 'move', dir };
  }

  // A finger, keyboard and gamepad can hold the same key at once.
  const owners = new Map();
  function press(key, source = 'keyboard', implicit = false) {
    if (!owners.has(key)) owners.set(key, new Set());
    owners.get(key).add(source);
    if (held.has(key)) return;
    held.add(key);
    used[key] = false;
    setKeyDown(deckEl, key, true);
    if (MODS.has(key)) onMods(held, null);
    if (implicit) { used[key] = true; lastKey = null; return; }
    const prev = lastKey;
    lastKey = key;

    if (DIRS.includes(key)) {
      const ev = dirEvent(key);
      emit(ev);
      stopRepeat();
      if (ev.type !== 'nav') {
        repeat = { key, t1: setTimeout(() => { repeat.t2 = setInterval(() => { if (held.has(key)) emit({ ...dirEvent(key), repeat: true }); }, 65); }, 320) };
      }
      return;
    }

    if (key === 'select') {
      selByShift = false;
      if (held.has('b')) { used.b = true; used.select = true; emit({ type: 'mute' }); return; }
      return;
    }

    if (key === 'b') {
      if (held.has('select')) { used.select = true; used.b = true; selByShift = true; emit({ type: 'selToggle' }); return; }
      if (held.has('a')) { used.a = true; used.b = true; emit({ type: 'del' }); }
      return;
    }

    if (key === 'a') {
      if (held.has('select')) {
        used.select = true; used.a = true;
        if (selByShift) {
          cloneTaps++;
          clearTimeout(cloneTimer);
          cloneTimer = setTimeout(() => { emit({ type: cloneTaps > 1 ? 'deepClone' : 'clone' }); cloneTaps = 0; cloneTimer = null; }, 260);
        } else emit({ type: 'paste' });
        return;
      }
      if (held.has('b')) { used.b = true; used.a = true; emit({ type: 'del' }); return; }
      const now = performance.now();
      const double = prev === 'a' && now - lastATime < DOUBLE_MS;
      lastATime = now;
      emit({ type: double ? 'aDouble' : 'a' });
      return;
    }

    if (key === 'start') {
      if (held.has('b') && held.has('select')) { used.b = true; used.select = true; emit({ type: 'clearMS' }); return; }
      if (held.has('b')) { used.b = true; emit({ type: 'solo' }); return; }
      if (held.has('select')) { used.select = true; emit({ type: 'playSong' }); return; }
      if (held.has('left')) { emit({ type: 'cue' }); return; }
      if (held.has('a')) { used.a = true; emit({ type: 'preview' }); return; }
      emit({ type: 'play' });
    }
  }

  function release(key, source = 'keyboard', cancel = false) {
    const sources = owners.get(key);
    if (!sources?.delete(source) || sources.size) return;
    owners.delete(key);
    if (cancel) {
      used[key] = true; // no tap, back, or delayed clone after losing focus
      lastKey = null;
      clearTimeout(cloneTimer);
      cloneTimer = null;
      cloneTaps = 0;
    }
    held.delete(key);
    setKeyDown(deckEl, key, false);
    if (DIRS.includes(key) && repeat?.key === key) stopRepeat();
    if (key === 'a') emit({ type: 'aUp', tap: !used.a }); // tap: A was not part of a combo
    if (key === 'start') emit({ type: 'playUp' }); // (a sound one listens to ends with it)
    if (key === 'b' && !used.b) emit({ type: 'b' });
    if (key === 'select' && !cloneTimer) selByShift = false;
    if (MODS.has(key)) onMods(held, used[key] ? null : key);
  }

  // touch / mouse: every finger holds its own button(s), so two-thumb combos work.
  // Which finger holds which keys is kept here, not on the drawn key: the deck is redrawn now and
  // then (REC, REH, octave, the phone's address bar changing the height), and a finger whose key
  // was redrawn under it must still release it. The release is heard on the whole window, so a
  // finger lifted off the deck lets go too.
  const fingers = new Map(); // pointerId -> keys, in press order
  const letGo = (id) => {
    const keys = fingers.get(id);
    if (!keys) return;
    fingers.delete(id);
    [...keys].reverse().forEach(key => release(key, id));
  };
  deckEl.addEventListener('pointerdown', (e) => {
    const chord = e.target.closest('[data-chord]');
    const el = chord ?? e.target.closest('[data-key]');
    if (!el) return;
    e.preventDefault();
    onGesture();
    letGo(e.pointerId); // an old press of this pointer that never saw its release
    try { el.setPointerCapture(e.pointerId); } catch { /* svg capture unsupported */ }
    // the bridge: one finger, two keys, pressed in the written order, released together
    const keys = chord ? chord.dataset.chord.split(' ') : [el.dataset.key];
    fingers.set(e.pointerId, keys);
    keys.forEach(key => press(key, e.pointerId));
  });
  const up = (e) => letGo(e.pointerId);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);
  deckEl.addEventListener('contextmenu', (e) => e.preventDefault());
  // the app goes to the background (call, app switch, screen off) while a key is held
  const all = () => {
    fingers.clear();
    for (const [key, sources] of owners) {
      for (const source of sources) release(key, source, true);
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) all(); });
  window.addEventListener('pagehide', all);

  window.addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    onGesture();
    if (!e.repeat) press(k);
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) release(k); });
  window.addEventListener('blur', all);

  /** A held key took part in something outside the deck (SHIFT+REC): its release does nothing. */
  const use = (key) => { used[key] = true; };
  /** After the deck was redrawn: show the keys that are still held as pressed. */
  const remark = () => held.forEach((k) => setKeyDown(deckEl, k, true));
  return { held, press, release, use, remark };
}
