// The hint line (line 20) while SHIFT, EDIT or OPTION is held: what that key does on this page.
// panel.js hints() asks heldPairs() when keys are held (main.js sets them after a short hold, see
// setHintMods). The line then lists, in this order and as far as it fits: the page's own hints that use
// the held key(s), for SHIFT the pages SHIFT + arrows lead to, this view's entries below, the keys that
// work on every page. Each entry is [key spec without the held key(s), label]; specs as in hints()
// (A = EDIT, B = OPT). Taken from the views' help (? key) and the key handling in main.js. An entry
// whose key a page's own hint already uses is left out (that hint knows the column), so a view's entry
// must hold wherever the cursor is. A page may list more pairs than fit: the rest only shows while the key
// is held (song and chain add EDIT + arrows that way, only where a chain or phrase is there to change).
import { VIEWS, home, mapViews, neighbour } from '../screens/map.js';

const NAME = { select: 'SHIFT', a: 'EDIT', b: 'OPT' };
const TOKENS = { select: /^(SHIFT|SEL)$/, a: /^(A|EDIT)$/, b: /^(B|OPT|OPTION)( ×2)?$/ };
const PAGE = { song: 'SONG', chain: 'CHAIN', phrase: 'PHRASE', inst: 'INST', project: 'PROJECT', mixer: 'MIXER', fx: 'FX', mods: 'MODS', pads: 'PADS', voice: 'DRUMS', turing: 'TURING', rhythm: 'RHYTHM', band: 'BAND', jam: 'JAM', groove: 'GROOVE', skip: 'SKIP', step: 'NOTE', curves: 'CURVES', macros: 'MACROS' };

// per view; keys: 'select', 'a', 'b', and two held as 'a b' (always in the order select, a, b)
const VIEW = {
  song: {
    select: [['B', 'SELECT'], ['A', 'PASTE']],
    a: [['B', 'DEL']],
    b: [['↑↓', '16 ROWS'], ['←→', 'SOLO SIDE'], ['A', 'DEL']],
    'a b': [['ARROWS', 'ERASE PATH']],
  },
  perform: {
    select: [['PLAY', 'OUT/IN']],
    a: [['ARROWS', 'CHAIN']],
  },
  chain: {
    select: [['B', 'SELECT'], ['A', 'PASTE']],
    a: [['B', 'DEL']],
    b: [['↑↓', 'CHAIN'], ['←→', 'TRACK'], ['A', 'DEL']],
    'a b': [['ARROWS', 'ERASE PATH']],
  },
  phrase: {
    select: [['B', 'SELECT'], ['A', 'PASTE']],
    a: [['B', 'DEL']],
    b: [['↑↓', 'PHRASE'], ['←→', 'TRACK'], ['A', 'DEL']],
    'a b': [['ARROWS', 'ERASE PATH']],
  },
  table: {
    select: [['B', 'SELECT'], ['A', 'PASTE']],
    a: [['B', 'DEL']],
    b: [['←→', 'INST'], ['A', 'DEL']],
  },
  inst: { select: [['B', 'COPY'], ['A', 'PASTE']], a: [['ARROWS', 'CHANGE']], b: [['←→', 'INST']] },
  cables: { a: [['ARROWS', 'CHANGE'], ['B', 'UNPLUG']], b: [['←→', 'INST'], ['A', 'UNPLUG']] },
  module: { a: [['←→', '±1'], ['↑↓', '±10'], ['PLAY', 'PREVIEW']], b: [['←→', 'MODULE']] },
  voice: { a: [['←→', 'TURN'], ['↑↓', 'x16']], b: [['←→', 'PAD']] },
  presets: { a: [['B', 'DEL USER']], b: [['A', 'DEL USER']] },
  samples: { a: [['→', 'EDIT COPY'], ['B', 'DELETE']], b: [['A', 'DELETE']] },
  mods: { select: [['B', 'COPY'], ['A', 'PASTE']], a: [['←→', 'CHANGE'], ['↑↓', 'x16'], ['B', 'OFF']], b: [['←→', 'INST'], ['A', 'OFF']] },
  fx: { select: [['B', 'COPY'], ['A', 'PASTE']], a: [['←→', 'TURN'], ['↑↓', 'x16'], ['B', 'ERASE ~']], b: [['←→', 'TRACK'], ['A', 'ERASE ~']] },
  macros: { a: [['ARROWS', 'SLIDE'], ['B', 'CLEAR']], b: [['←→', 'TRACK'], ['A', 'CLEAR']] },
  macro: { a: [['ARROWS', 'CHANGE'], ['B', 'REMOVE']], b: [['A', 'REMOVE']] },
  macropre: {},
  fxlist: { b: [['↑↓', 'GROUP']] },
  mixer: { a: [['←→', 'FINE'], ['↑↓', 'COARSE']] },
  project: { a: [['ARROWS', 'CHANGE']] },
  projects: { a: [['B ×2', 'DELETE']], b: [['A', 'DELETE']] },
  phtools: { a: [['←→', 'VALUE'], ['↑↓', 'TURN']] },
  step: { a: [['ARROWS', 'CHANGE'], ['B', 'RESET']], b: [['A', 'RESET']] },
  curves: { a: [['↑↓', 'MOVE'], ['←→', '±1'], ['B', 'ERASE']], b: [['A', 'ERASE']] },
  turing: { a: [['←→', 'TURN'], ['↑↓', 'NEXT MARK'], ['B', 'SONG KEY']], b: [['←→', 'TRACK']] },
  rhythm: { b: [['←→', 'TRACK']] },
  plr: { b: [['←→', 'TRACK']] },
  plrknobs: { b: [['←→', 'TRACK']] },
  band: { b: [['←→', 'TRACK']] },
  jam: { a: [['ARROWS', 'MOVE'], ['B', 'MIDDLE']], b: [['←→', 'TRACK']] },
  bform: { b: [['←→', 'TRACK']] },
  btake: { b: [['←→', 'TRACK']] },
  skip: { a: [['←→', 'FINE'], ['↑↓', 'COARSE']] },
  smpedit: { a: [['←→', 'FINE'], ['↑↓', 'COARSE']] },
  cuts: { a: [['←→', 'MOVE'], ['↑↓', 'MOVE MORE'], ['B', 'DELETE']], b: [['A', 'DELETE']] },
  groove: { a: [['ARROWS', 'CHANGE'], ['B', 'RESET']], b: [['A', 'RESET']] },
  env: { a: [['ARROWS', 'CHANGE']] },
  pads: { a: [['B', 'ROLL']], b: [['A', 'ROLL'], ['TAP', 'ROLL'], ['←→', 'TRACK']] },
};
// what works on every page (main.js playKey, the REC key)
const EVERYWHERE = {
  select: [['PLAY', 'SONG'], ['REC', 'SKIP BACK']],
  b: [['PLAY', 'SOLO'], ['SHIFT', 'MUTE'], ['REC', 'CAPTURE']],
  'select b': [['PLAY', 'CLEAR M/S']],
};

/** Where SHIFT + an arrow leads from this view (as main.js onInput 'nav' does): a page of the map, 'perform' or null. */
function navPage(app, dir, view = app.ui.screen) {
  const perf = app.ui.perf;
  if (view === 'song' && dir === 'left') return perf ? null : 'perform';
  if (view === 'song' && dir === 'right' && perf) return 'song';
  const t = neighbour(view, dir, mapViews(app));
  if (!t && perf && dir === 'left' && VIEWS[home(view)]?.c === 1) return 'perform';
  // as main.js goView: CHAIN only from a song cell with a chain, PHRASE only from a chain row with a phrase
  const { ui, project } = app;
  if (view === 'song' && t === 'chain' && (project.song[ui.song.row]?.[ui.song.col] ?? null) === null) return null;
  if (view === 'chain' && t === 'phrase' && (ui.chainId == null ? null : project.chains[ui.chainId]?.[ui.chain.row]?.p ?? null) === null) return null;
  return t;
}

/** The pair's key spec without the held keys, or null when it does not use all of them (or uses only them). */
function without(spec, held) {
  if (/^A A\b/.test(spec)) return null; // a double tap is no combination
  const tokens = spec.split('+').map((t) => t.trim());
  const rest = [...tokens];
  for (const m of held) {
    const i = rest.findIndex((t) => TOKENS[m].test(t));
    if (i < 0) return null;
    const twice = rest[i].endsWith('×2') ? ' ×2' : '';
    rest.splice(i, 1);
    if (twice && rest.length) rest[rest.length - 1] += twice;
  }
  return rest.length ? rest.join('+') : null;
}

/**
 * The hint line while keys are held: { prefix, pairs }. held: of 'select', 'a', 'b' in that order;
 * pairs: what the page itself shows right now; app: for the view, PERFORM, selection and the map.
 */
export function heldPairs(app, held, pairs) {
  const view = app.ui.screen === 'song' && app.ui.perf ? 'perform' : app.ui.screen;
  const key = held.join(' ');
  // selecting or placing a block: only the page's own hints (OPT + arrows move it there)
  const sel = app.ui.sel?.view === app.ui.screen || app.ui.place?.view === app.ui.screen;
  const out = [];
  // one key once; ARROWS and the single arrow pairs stand for the same keys
  const arrows = (k) => k === 'ARROWS' || k === '←→' || k === '↑↓';
  const add = (spec, label) => { if (spec && !out.some(([k]) => k === spec || (spec === 'ARROWS' && arrows(k)) || (k === 'ARROWS' && arrows(spec)))) out.push([spec, label]); };
  pairs.forEach(([spec, label]) => add(without(spec, held), label));
  if (key === 'select') ['right', 'left', 'up', 'down'].forEach((dir) => { const id = navPage(app, dir), to = id === 'perform' ? 'PERFORM' : PAGE[id]; if (to) add({ right: '→', left: '←', up: '↑', down: '↓' }[dir], to); });
  if (!sel) (VIEW[view]?.[key] ?? []).forEach(([s, l]) => add(s, l));
  if (!sel) (EVERYWHERE[key] ?? []).forEach(([s, l]) => add(s, l));
  return { prefix: `${held.map((m) => NAME[m]).join('+')}+`, pairs: out };
}
