// View map, laid out like the M8: the main row is PERFORM - SONG - CHAIN - PHRASE - INSTRUMENT.
// PROJECT sits above SONG, MIXER and the track FX below it. The instrument has a column of its
// own: MODS above it, the LIVE PADS below it (they play the instrument you just saw) and the
// DRUM SYNTH below the pads. PERFORM (left of SONG) is reserved for the performance mode.
export const VIEWS = {
  perform: { r: 0, c: 0, code: 'F', name: 'PERFORM', soon: true },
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
};

/** Sub-views are opened with EDIT and closed with OPT; the mini-map shows their parent. */
export const PARENT = { module: 'inst', cables: 'inst', presets: 'inst', samples: 'inst', fxhelp: 'phrase', projects: 'project', fxlist: 'fx' };
export const home = (id) => PARENT[id] ?? id;

/** Title of a view; a sub-view shows its path, like INST/MODULE. */
const SUB_NAMES = { module: 'MODULE', cables: 'CABLES', presets: 'PRESETS', samples: 'SAMPLES', fxhelp: 'COMMANDS', projects: 'PROJECTS', fxlist: 'FX LIST' };
const SHORT = { inst: 'INST', phrase: 'PHRASE', project: 'PROJECT', fx: 'FX' };
export function viewPath(id) {
  const parent = PARENT[id];
  if (parent) return `${SHORT[parent] ?? VIEWS[parent].name}/${SUB_NAMES[id] ?? id.toUpperCase()}`;
  return VIEWS[id]?.name ?? id.toUpperCase();
}

const D = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
export function neighbour(id, dir) {
  const v = VIEWS[home(id)];
  const [dr, dc] = D[dir];
  const hit = Object.entries(VIEWS).find(([, x]) => x.r === v.r + dr && x.c === v.c + dc);
  return hit ? hit[0] : null;
}
