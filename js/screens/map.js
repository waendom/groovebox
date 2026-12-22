// View map, laid out like the M8: the main row is SONG - CHAIN - PHRASE - INSTRUMENT.
// PROJECT sits above SONG, MIXER and the track FX below it. The instrument has a column of its
// own: MODS above it, the LIVE PADS below it (they play the instrument you just saw) and the
// DRUM SYNTH below the pads. TABLE is right of INST, MACROS (knobs moved together) below it. NOTE sits above PHRASE while its cursor is on a note. GROOVE sits above CHAIN and is on the map only while you are on CHAIN. The performance mode is not a view of its own: SELECT+LEFT on SONG
// switches the song view into it, and only then the maps show a blinking F in column 0.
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
  groove: { r: -1, c: 2, code: 'G', name: 'GROOVE' },
  table: { r: 0, c: 5, code: 'B', name: 'TABLE' },
  step: { r: -1, c: 3, code: 'N', name: 'NOTE' },
  macros: { r: 1, c: 5, code: 'K', name: 'MACROS' },
};

/** Sub-views are opened with EDIT and closed with OPT; the mini-map shows their parent. */
export const PARENT = { smpedit: 'samples', cuts: 'inst', env: 'inst', module: 'inst', cables: 'inst', presets: 'inst', samples: 'inst', fxhelp: 'phrase', projects: 'project', export: 'project', fxlist: 'fx', phtools: 'phrase', macro: 'macros' };
/** The map view a page belongs to (a sub-view of a sub-view, like SAMPLES/EDIT, goes up twice). */
export const home = (id) => { let v = id; for (let k = 0; k < 3 && PARENT[v]; k++) v = PARENT[v]; return v; };
/** The page OPT goes back to from here, { id, name }, or null on a page of the map (there OPT alone does not leave). */
export function backOf(app) {
  const { ui } = app, id = ui.screen;
  const to = id === 'project' ? (ui.versions || ui.nameKb ? 'project' : null)
    : id === 'presets' ? ui.presets.back ?? 'inst' : id === 'fxlist' ? ui.fxlist.back ?? 'fx'
      : id === 'fxhelp' ? (ui.fxhelp.src === 'table' ? 'table' : 'phrase') : PARENT[id] ?? null;
  return to && { id: to, name: SHORT_BACK[to] ?? VIEWS[to]?.name ?? to.toUpperCase() };
}
const SHORT_BACK = { inst: 'INST', fx: 'FX', voice: 'DRUMS', pads: 'PADS' };
/** LIVE PADS and DRUM SYNTH belong to a drum kit: without one on INST they leave the map. */
export const KIT_VIEWS = ['pads', 'voice'];
/** GROOVE (G above CHAIN) shows only on CHAIN, on GROOVE itself, or with the menu's cursor on one of them. */
export const CHAIN_VIEWS = ['chain', 'groove'];
/** NOTE (N above PHRASE): only while PHRASE's cursor is on a note, on NOTE itself, or with the menu's cursor on it. */
export const onNote = (app) => {
  const { ui, project } = app;
  return ui.screen === 'phrase' && ui.phrase?.col === 0 && (project.phrases?.[ui.phraseId]?.[ui.phrase.row]?.n ?? -1) >= 0;
};
export const hiddenViews = (app, at = null) => [
  ...(app.project.instruments[app.ui.instId]?.type === 'kit' ? [] : KIT_VIEWS),
  ...(app.engine?.samples?.hasSkip?.() ? [] : ['skip']),
  ...(CHAIN_VIEWS.includes(home(app.ui.screen)) || CHAIN_VIEWS.includes(at) ? [] : ['groove']),
  ...(app.ui.screen === 'step' || at === 'step' || onNote(app) ? [] : ['step']),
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
  if (skip) out.skip = SKIP_VIEW;
  return out;
}

/** Title of a view; a sub-view shows its path, like INST/MODULE. */
const SUB_NAMES = { smpedit: 'EDIT', cuts: 'SLICES', env: 'ENVELOPES', module: 'MODULE', cables: 'CABLES', presets: 'PRESETS', samples: 'SAMPLES', fxhelp: 'COMMANDS', projects: 'PROJECTS', export: 'EXPORT', fxlist: 'FX LIST', phtools: 'TOOLS', macro: 'SETUP' };
const SHORT = { inst: 'INST', phrase: 'PHRASE', project: 'PROJECT', fx: 'FX', samples: 'SAMPLES' };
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
