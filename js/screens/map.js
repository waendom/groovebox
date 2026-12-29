// View map, laid out like the M8: the main row is SONG - CHAIN - PHRASE - INSTRUMENT.
// PROJECT sits above SONG, MIXER and the track FX below it, only while you are on one of the three. The instrument has a
// column of its own: MODS above it, the LIVE PADS below it (they play the instrument you just saw) and the
// DRUM SYNTH below the pads. MACROS (knobs moved together) is right of INST. Below PHRASE stand two pages, each with one
// that belongs to it on its left, there only while you are on one of the two: TURING (which notes) with RHYTHM (when),
// BAND (the musicians) with JAM (eight sliders for all of them). Above PHRASE it goes into depth: NOTE while the cursor
// is on a note, then CURVES (what knobs do over the phrase). So PHRASE never unfolds more than two pages downwards; TURING,
// BAND and CURVES stay on the map everywhere while the phrase uses them (state/inuse.js). GROOVE sits above CHAIN and is
// on the map only while you are on CHAIN. The performance mode is not a view of its own: SELECT+LEFT on SONG
// switches the song view into it, and only then the maps show a blinking F in column 0.
import { phraseUses } from '../state/inuse.js';

export const VIEWS = {
  song: { r: 0, c: 1, code: 'S', name: 'SONG' },
  chain: { r: 0, c: 2, code: 'C', name: 'CHAIN' },
  phrase: { r: 0, c: 3, code: 'P', name: 'PHRASE' },
  inst: { r: 0, c: 4, code: 'I', name: 'INSTRUMENT' },
  project: { r: -1, c: 1, code: 'P', name: 'PROJECT' },
  mixer: { r: 1, c: 1, code: 'V', name: 'MIXER' },
  fx: { r: 2, c: 1, code: 'E', name: 'TRACK FX' },
  mods: { r: -1, c: 4, code: 'M', name: 'MODS' },
  pads: { r: 1, c: 4, code: 'L', name: 'LIVE PADS' },
  voice: { r: 2, c: 4, code: 'D', name: 'DRUM SYNTH' },
  turing: { r: 1, c: 3, code: 'T', name: 'TURING' },
  rhythm: { r: 1, c: 2, code: 'R', name: 'RHYTHM' },
  band: { r: 2, c: 3, code: 'B', name: 'BAND' },
  jam: { r: 2, c: 2, code: 'J', name: 'JAM' },
  groove: { r: -1, c: 2, code: 'G', name: 'GROOVE' },
  step: { r: -1, c: 3, code: 'N', name: 'NOTE' },
  curves: { r: -2, c: 3, code: 'U', name: 'CURVES' },
  macros: { r: 0, c: 5, code: 'K', name: 'MACROS' },
};

/** Sub-views are opened with EDIT and closed with OPT; the mini-map shows their parent. */
/** (TABLE left the map on 22.12.2026: an instrument that has one opens it from INST.) */
/** (HISTORY belongs to the page it was opened from: screens/history.js sets hist and takes.) */
export const PARENT = { hist: 'song', hopt: 'hist', htracks: 'hopt', hev: 'hist', takes: 'hist', perf: 'prec', groups: 'mixer', freeze: 'mixer', rsteps: 'rhythm', lanes: 'rhythm', plr: 'band', plrknobs: 'plr', plrkit: 'plr', plrprof: 'plr', blinks: 'band', bchords: 'band', bform: 'band', bcond: 'band', bstory: 'band', bcast: 'band', btake: 'band', table: 'inst', smpedit: 'samples', vsounds: 'inst', cuts: 'inst', module: 'inst', cables: 'inst', presets: 'inst', samples: 'inst', fxhelp: 'phrase', projects: 'project', prec: 'project', transfer: 'project', system: 'project', learn: 'project', demos: 'learn', export: 'transfer', fxlist: 'fx', phtools: 'phrase', macro: 'macros', macropre: 'macro' };
/** The map view a page belongs to (a sub-view of a sub-view, like SAMPLES/EDIT, goes up twice). */
export const home = (id) => { let v = id; for (let k = 0; k < 7 && PARENT[v]; k++) v = PARENT[v]; return v; };
/** LIVE PADS and DRUM SYNTH belong to a drum kit: without one on INST they leave the map. */
export const KIT_VIEWS = ['pads', 'voice'];
/** GROOVE (G above CHAIN) shows only on CHAIN, on GROOVE itself, or with the menu's cursor on one of them. */
export const CHAIN_VIEWS = ['chain', 'groove'];
/** NOTE (N above PHRASE): only while PHRASE's cursor is on a note (its whole column asks the same, so no letter jumps),
 *  on NOTE itself, or with the menu's cursor on it. */
export const onNote = (app) => {
  const { ui, project } = app;
  return COLUMN.includes(home(ui.screen)) && ui.screen !== 'step' && ui.phrase?.col === 0 && (project.phrases?.[ui.phraseId]?.[ui.phrase.row]?.n ?? -1) >= 0;
};
/** PHRASE and the pages that belong to it. T and B show while you are on one of them, or while the phrase uses them. */
export const COLUMN = ['phrase', 'step', 'curves', 'turing', 'rhythm', 'band', 'jam'];
/** R stands beside T, J beside B: only while you are on one of the two. */
const PAIRS = [['turing', 'rhythm'], ['band', 'jam']];
/** MIXER and TRACK FX: only while you are on SONG, or on one of them. */
const UNDER = ['mixer', 'fx'];
/** Views that are not on the map now. at: the cursor of the menu, whose map shows every page of the app (only G, N, U, S, L
 *  and D come and go there too); without it the small map beside the pages, which is also what SHIFT+arrows walk. */
export const hiddenViews = (app, at = null) => [
  ...(app.project.instruments[app.ui.instId]?.type === 'kit' ? [] : KIT_VIEWS),
  ...(app.engine?.samples?.hasSkip?.() ? [] : ['skip']),
  ...(CHAIN_VIEWS.includes(home(app.ui.screen)) || CHAIN_VIEWS.includes(at) ? [] : ['groove']),
  ...(app.ui.screen === 'step' || at === 'step' || onNote(app) ? [] : ['step']),
  ...(() => {
    const here = home(app.ui.screen), uses = phraseUses(app), inCol = COLUMN.includes(here);
    if (at !== null) return inCol || COLUMN.includes(at) || uses.curves ? [] : ['curves'];
    return [
      ...(uses.curves || (inCol && (here === 'step' || here === 'curves' || !onNote(app))) ? [] : ['curves']),
      ...(inCol || uses.turing ? [] : ['turing']),
      ...(inCol || uses.band ? [] : ['band']),
      ...PAIRS.filter((pair) => !pair.includes(here)).map((pair) => pair[1]),
    ];
  })(),
  ...(at !== null || ['song', ...UNDER].includes(home(app.ui.screen)) ? [] : UNDER),
];
/** SKIP BACK (S): under INST while a skip back recording exists; the kit views move one row down. */
export const SKIP_VIEW = { r: 1, c: 4, code: 'S', name: 'SKIP BACK' };
/** The map as it stands: views that are there now, at their places (at: the menu's cursor). */
export function mapViews(app, at = null) {
  const hidden = hiddenViews(app, at);
  const skip = !hidden.includes('skip');
  const out = {};
  for (const [id, v] of Object.entries(VIEWS)) {
    if (hidden.includes(id)) continue;
    out[id] = skip && KIT_VIEWS.includes(id) ? { ...v, r: v.r + 1 } : v;
  }
  if (out.curves && !out.step) out.curves = { ...out.curves, r: -1 };
  if (skip) out.skip = SKIP_VIEW;
  return out;
}

/** Two rows above PHRASE (N, and U over it), or room for them while N comes and goes with the cursor: so no letter moves with it. */
export const tallMap = (app, views) => views.curves?.r === -2 || (COLUMN.includes(home(app.ui.screen)) && phraseUses(app).curves);

/** Title of a view; a sub-view shows its path, like INST/MODULE. */
const SUB_NAMES = { hist: 'HISTORY', hopt: 'OPTIONS', htracks: 'TRACKS', hev: 'EVENTS', takes: 'MOMENTS', perf: 'PERFORMANCE', groups: 'GROUPS', freeze: 'FREEZE', rsteps: 'STEPS', lanes: 'LANES', plr: 'PLAYER', plrknobs: 'DETAILS', plrkit: 'PADS', plrprof: 'PROFILE', blinks: 'CONNECTIONS', bchords: 'HARMONY', bform: 'FORM', bcond: 'CONDUCTOR', bstory: 'STORY', bcast: 'CAST', btake: 'TAKE', table: 'TABLE', smpedit: 'EDIT', vsounds: 'SOUNDS', cuts: 'SLICES', module: 'MODULE', cables: 'CABLES', presets: 'PRESETS', samples: 'SAMPLES', fxhelp: 'COMMANDS', projects: 'LOAD', prec: 'RECORDING', transfer: 'TRANSFER', system: 'SYSTEM', learn: 'LEARN', demos: 'DEMOS', export: 'EXPORT', fxlist: 'FX LIST', phtools: 'TOOLS', macro: 'SETUP', macropre: 'PRESETS' };
const SHORT = { transfer: 'TRANSFER', learn: 'LEARN', rhythm: 'RHYTHM', plr: 'PLAYER', band: 'BAND', inst: 'INST', phrase: 'PHRASE', project: 'PROJECT', fx: 'FX', samples: 'SAMPLES', macro: 'MACRO', hist: 'HISTORY', hopt: 'OPTIONS', prec: 'RECORDING' };
export function viewPath(id) {
  const parent = PARENT[id];
  if (parent) return `${SHORT[parent] ?? VIEWS[parent].name}/${SUB_NAMES[id] ?? id.toUpperCase()}`;
  return VIEWS[id]?.name ?? id.toUpperCase();
}

const D = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
/**
 * The view one SELECT+arrow step away. Up and down go to the next view straight above or below.
 * Left and right always go on: to the nearest column that way, and in it to the closest row
 * (MIXER right goes to CHAIN, PADS left to PHRASE), so no detour up first.
 */
export function neighbour(id, dir, views = VIEWS) {
  const v = views[home(id)] ?? VIEWS[home(id)] ?? SKIP_VIEW;
  const [dr, dc] = D[dir];
  const all = Object.entries(views);
  if (!dc) {
    const hit = all.find(([, x]) => x.r === v.r + dr && x.c === v.c);
    return hit ? hit[0] : null;
  }
  const ahead = all.filter(([, x]) => (x.c - v.c) * dc > 0);
  if (!ahead.length) return null;
  const col = Math.min(...ahead.map(([, x]) => Math.abs(x.c - v.c)));
  const inCol = ahead.filter(([, x]) => Math.abs(x.c - v.c) === col);
  // closest row; on a tie the main row (r = 0), then the upper one
  inCol.sort(([, a], [, b]) => Math.abs(a.r - v.r) - Math.abs(b.r - v.r) || Math.abs(a.r) - Math.abs(b.r) || a.r - b.r);
  return inCol[0][0];
}
