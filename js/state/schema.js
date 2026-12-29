import { ARTICULATORS } from '../audio/pm/articulators.js';
import { makeNames } from '../audio/drum/makes.js';
// Parameter schemas shared by screens and audio. Every value is stored as one byte (00-FF)
// or a small enum index; fmt() turns it into a readable value.

const ms = (v) => (v < 1000 ? `${Math.round(v)}MS` : `${(v / 1000).toFixed(1)}S`);
const hz = (v) => (v < 1000 ? `${Math.round(v)}HZ` : `${(v / 1000).toFixed(1)}K`);
const pct = (b) => `${Math.round((b / 255) * 100)}%`;

export const conv = {
  cutoff: (b) => 20 * 2 ** ((b / 255) * 10),            // 20 Hz .. 20 kHz
  time: (b) => 0.5 * 2 ** (b / 22),                       // 0.5 ms .. ~1.5 s
  lfoRate: (b) => 0.05 * 2 ** (b / 24),                    // 0.05 .. ~78 Hz
  drumFreq: (b) => 30 * 2 ** (b / 32),                     // 30 Hz .. 7.7 kHz
  drumDecay: (b) => 10 * 2 ** (b / 32),                    // 10 ms .. 2.5 s
  level: (b) => (b / 255) ** 2 * 1.4,
  db: (b) => {
    if (b === 0) return '-INF';
    const d = 20 * Math.log10((b / 255) ** 2 * 1.4);
    return Math.abs(d) >= 9.95 ? `${Math.round(d)}DB` : `${d.toFixed(1)}DB`;
  },
};

const p = (k, label, def, fmt, max = 255, enumLabels = null) => ({ k, label, def, fmt, max, enumLabels });
const en = (k, label, labels, def = 0) => p(k, label, def, (v) => labels[v], labels.length - 1, labels);

export const WAVES = ['SIN', 'TRI', 'SAW', 'SQR'];
export const LFO_DIVS = ['4 BAR', '2 BAR', '1 BAR', '1/2', '1/4', '1/4T', '1/8', '1/8T', '1/16', '1/16T', '1/32'];
export const LFO_STEPS = [64, 32, 16, 8, 4, 8 / 3, 2, 4 / 3, 1, 2 / 3, 0.5];
export const lfoDiv = (b) => Math.min(LFO_DIVS.length - 1, Math.floor((b / 256) * LFO_DIVS.length));
export const FILTER_MODES = ['LP24', 'LP12', 'BP', 'HP'];
export const ROUTES = ['FX', 'DRY'];

/* ---------------- synth modules ---------------- */
export const MODULES = {
  note: {
    name: 'NOTE IN', short: 'NOTE', ins: [], outs: ['PITCH', 'GATE', 'VEL'],
    params: [en('mode', 'MODE', ['MONO', 'LEGATO']), p('glide', 'GLIDE', 40, (b) => ms(b * 4))],
  },
  osc: {
    name: 'OSC', short: 'OSC', ins: ['PITCH', 'FM'], outs: ['OUT'],
    params: [en('wave', 'WAVE', WAVES, 2), p('oct', 'OCTAVE', 3, (b) => `${b - 3 >= 0 ? '+' : ''}${b - 3}`, 6),
      p('semi', 'SEMI', 12, (b) => `${b - 12 >= 0 ? '+' : ''}${b - 12}`, 24), p('fine', 'FINE', 100, (b) => `${b - 100 >= 0 ? '+' : ''}${b - 100}C`, 200),
      en('uni', 'UNISON', ['1', '3', '5', '7']), p('spread', 'SPREAD', 60, (b) => `${Math.round((b / 255) * 50)}C`),
      p('level', 'LEVEL', 200, conv.db)],
  },
  noise: {
    name: 'NOISE', short: 'NOISE', ins: [], outs: ['OUT'],
    params: [p('color', 'COLOUR', 150, (b) => hz(conv.cutoff(b))), p('level', 'LEVEL', 160, conv.db)],
  },
  mixer: {
    name: 'MIXER', short: 'MIX', ins: ['IN1', 'IN2', 'IN3'], outs: ['OUT'],
    params: [p('l1', 'IN 1', 200, conv.db), p('l2', 'IN 2', 200, conv.db), p('l3', 'IN 3', 200, conv.db)],
  },
  filter: {
    name: 'FILTER', short: 'FILT', ins: ['IN', 'CUT'], outs: ['OUT'],
    params: [en('mode', 'MODE', FILTER_MODES), p('cutoff', 'CUTOFF', 110, (b) => hz(conv.cutoff(b))),
      p('reso', 'RESO', 100, pct), p('drive', 'DRIVE', 40, pct), p('keytrk', 'KEYTRK', 128, pct)],
  },
  amp: {
    name: 'AMP', short: 'AMP', ins: ['IN', 'CV'], outs: ['OUT'],
    params: [p('level', 'LEVEL', 200, conv.db)],
  },
  lfo: {
    name: 'LFO', short: 'LFO', ins: [], outs: ['OUT'],
    params: [en('wave', 'WAVE', WAVES), en('sync', 'SYNC', ['FREE', 'TEMPO']),
      { ...p('rate', 'RATE', 120, (b) => { const r = conv.lfoRate(b); return `${r < 10 ? r.toFixed(2) : r.toFixed(1)}HZ`; }), fmtCtx: (b, v) => (v.sync ? LFO_DIVS[lfoDiv(b)] : null) },
      p('depth', 'DEPTH', 255, pct)],
  },
  env: {
    name: 'ENV', short: 'ENV', ins: ['GATE'], outs: ['OUT'],
    params: [p('a', 'ATTACK', 10, (b) => ms(conv.time(b))), p('d', 'DECAY', 150, (b) => ms(conv.time(b))),
      p('s', 'SUSTAIN', 200, pct), p('r', 'RELEASE', 140, (b) => ms(conv.time(b)))],
  },
  chorus: {
    name: 'CHORUS', short: 'CHOR', ins: ['IN'], outs: ['L', 'R'],
    params: [p('rate', 'RATE', 60, (b) => `${(0.05 + (b / 255) * 4).toFixed(2)}HZ`), p('depth', 'DEPTH', 120, pct), p('mix', 'MIX', 90, pct)],
  },
  output: {
    name: 'OUTPUT', short: 'OUT', ins: ['L', 'R'], outs: [],
    params: [p('vol', 'VOLUME', 200, conv.db), p('pan', 'PAN', 128, (b) => (b === 128 ? 'C' : b < 128 ? `L${128 - b}` : `R${b - 128}`)),
      en('route', 'ROUTE', ROUTES)],
  },
};

/** Port type, used for cable colour: audio, mod or gate. */
export function portType(moduleType, port) {
  if (port === 'GATE') return 'gate';
  if (['PITCH', 'VEL'].includes(port)) return 'mod';
  if (moduleType === 'lfo' || moduleType === 'env') return 'mod';
  if (port === 'CUT' || port === 'CV' || port === 'FM') return 'mod';
  return 'audio';
}

/* ---------------- drum voices ---------------- */
// Numbers are stored in songs: new models only at the end. Up to NOISE electric (js/audio/drums.js), then SAMPLE,
// from DRUM_REAL on simulated drums that really swing (js/audio/drum/kit.js MODELS, the same order).
export const DRUM_MODELS = ['KICK', 'SNARE', 'HAT', 'CLAP', 'TOM', 'PERC', 'FM', 'NOISE', 'SAMPLE',
  'REAL KICK', 'REAL SNARE', 'REAL TOM', 'REAL HAT', 'REAL CYMBAL', 'REAL CLAP', 'REAL SKIN', 'REAL WOOD', 'REAL METAL', 'REAL SHAKER'];
export const DRUM_REAL = 9;
/** As they stand on the screen (five characters), and the order EDIT + arrows goes through. The electric models of the first versions are only there for songs that use them. */
export const DRUM_NAMES = ['E.KIK', 'E.SNR', 'E.HAT', 'E.CLP', 'E.TOM', 'E.PRC', 'E.FM', 'E.NOI', 'SAMPL', 'KICK', 'SNARE', 'TOM', 'HAT', 'CYMBL', 'CLAP', 'SKIN', 'WOOD', 'METAL', 'SHAKE'];
export const DRUM_ORDER = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 8];
export const isRealDrum = (model) => model >= DRUM_REAL;
/** For a line of text: SNARE, or ELECTRIC SNARE. */
export const drumTitle = (model) => (isRealDrum(model) ? DRUM_MODELS[model].slice(5) : model === DRUM_SAMPLE ? 'SAMPLE' : `ELECTRIC ${DRUM_MODELS[model]}`);
/** The model by steps from here, in the order of the list (from an old electric one: into the list). */
export const nextDrum = (model, by) => { const i = DRUM_ORDER.indexOf(model); return i < 0 ? DRUM_ORDER[by < 0 ? DRUM_ORDER.length - 1 : 0] : DRUM_ORDER[(i + by + DRUM_ORDER.length * 2) % DRUM_ORDER.length]; };
/** SAMPLE pads (SP-404 style): each pad plays its own sample (pad.sample); TUNE is in semitones around 80. */
export const DRUM_SAMPLE = 8; // (stays 8: songs hold the number)
export const padSemis = (b) => Math.round(((b - 128) / 128) * 24);
export const DRUM_WAVES = ['SIN', 'TRI', 'SAW', 'SQR'];
// Drum voice: oscillator / noise models, then a resonant low-pass with its own envelope and an
// accent, laid out like a bass-line synth's front panel (cutoff, resonance, env mod, decay, accent).
export const DRUM_PARAMS = [
  p('tune', 'TUNE', 64, (b) => hz(conv.drumFreq(b))),
  p('pitch', 'PITCH', 0, (b) => `${Math.round((b / 255) * 48)}ST`),
  p('ptime', 'P.TIME', 40, (b) => ms(1 + b * 0.8)),
  en('wave', 'WAVE', DRUM_WAVES),
  p('cutoff', 'CUTOFF', 255, (b) => hz(conv.cutoff(b))),
  p('reso', 'RESO', 0, pct),
  p('envmod', 'ENVMOD', 0, pct),
  p('fdecay', 'FDECAY', 110, (b) => ms(conv.drumDecay(b))),
  p('decay', 'DECAY', 128, (b) => ms(conv.drumDecay(b))),
  p('accent', 'ACCENT', 0, pct),
  p('drive', 'DRIVE', 0, pct),
  p('level', 'LEVEL', 200, conv.db),
  p('noise', 'NOISE', 0, pct),
  p('tone', 'TONE', 180, (b) => hz(Math.min(18000, 200 * 2 ** (b / 32)))),
  p('pan', 'PAN', 128, (b) => (b === 128 ? 'C' : b < 128 ? `L${128 - b}` : `R${b - 128}`)),
  // amp envelope of the pad as on drum machines (attack, hold, decay): 0 = as before (instant, no hold)
  p('attack', 'ATTACK', 0, (b) => (b ? ms(conv.time(b)) : '0MS')),
  p('hold', 'HOLD', 0, (b) => (b ? ms(conv.time(b)) : '0MS')),
  // simulated drums only: where the stick lands, the shell (or what the model makes of it), how much of the room
  p('spot', 'SPOT', 60, pct), p('body', 'BODY', 128, pct), p('room', 'ROOM', 0, pct),
  // every drum: how much its sound moves by itself from hit to hit and over the bars (state/wander.js)
  p('wander', 'WANDER', 0, (b) => (b ? pct(b) : 'OFF')),
  // simulated drums: which one of its kind, a real drum or a machine's (js/audio/drum/makes.js)
  p('make', 'DRUM', 0, String),
];
/** Seconds until a simulated drum has died away (60 dB): cymbals ring longer than a block of wood. */
const RING = [1.6, 1, 1.6, 3.2, 6, 0.5, 1.6, 0.8, 4, 0.5];
export const drumRing = (model, b) => (conv.drumDecay(b) / 1000) * (RING[model - DRUM_REAL] ?? 1);
const place = (a, z) => (b) => (b < 26 ? a : b > 229 ? z : pct(b));
// what the knobs of a simulated drum are called, how they read, and what they do (info line). In the middle HARD, SHELL and
// the model's own knob leave a drum as it was measured
const SKINS = { spot: ['SPOT', place('MIDDLE', 'RIM'), 'WHERE IT IS HIT'], tone: ['HARD', pct, 'SOFT TO HARD BEATER'], decay: ['RING', null, 'HOW LONG THE DRUM RINGS'], body: ['SHELL', place('DEEP', 'FLAT'), 'DEPTH OF THE SHELL'], tune: ['TUNE', null, 'HOW TIGHT THE SKIN IS'] };
const STICK = ['HARD', pct, 'SOFT MALLET TO HARD STICK'], ROOM = ['ROOM', pct, 'HOW MUCH ROOM YOU HEAR'], BEND = ['BEND', pct, 'HARD HITS START HIGHER IN PITCH'], TICK = ['STICK', pct, 'CLICK OF THE STICK'];
const REAL = [
  { ...SKINS, noise: ['CLICK', pct, 'CLICK OF THE BEATER'] },
  { ...SKINS, noise: ['WIRES', (b) => (b < 3 ? 'OFF' : pct(b)), 'SNARE WIRES: LOOSE TO TIGHT'] },
  { ...SKINS, noise: ['STICK', pct, 'CLICK OF THE STICK'] },
  { tune: ['SIZE', null, 'LOW: BIG, THICK CYMBALS'], spot: ['SPOT', place('BELL', 'EDGE'), 'WHERE IT IS HIT'], tone: STICK, decay: ['RING', null, 'HOW LONG THE OPEN HAT RINGS'], body: ['LOOSE', pct, 'RATTLE WHEN HALF OPEN'], noise: ['OPEN', pct, 'CLOSED TO OPEN HAT'] },
  { tune: ['SIZE', null, 'LOW: BIG, THICK CYMBAL'], spot: ['SPOT', place('BELL', 'EDGE'), 'WHERE IT IS HIT'], tone: STICK, decay: ['RING', null, 'HOW LONG IT RINGS'], body: ['RIVETS', pct, 'ADDS SIZZLE'], noise: ['WASH', pct, 'HOW MUCH IT HISSES'] },
  { tune: ['TUNE', null, 'BIG HANDS TO SMALL HANDS'], spot: ['SPOT', pct, 'PALMS TO FINGERS'], tone: ['HARD', pct, 'SOFT TO SHARP'], decay: ['RING', null, 'HOW LONG IT RINGS'], body: ['APART', pct, 'CLAPS TOGETHER OR SPREAD OUT'], noise: ['HANDS', (b) => String(1 + Math.round((b / 255) * 9)), 'HOW MANY PEOPLE CLAP'] },
  { ...SKINS, tone: ['HARD', pct, 'FLAT HAND TO FINGERTIPS'], noise: ['SLAP', pct, 'SOUND OF THE HAND'] },
  { tune: ['TUNE', null, 'PITCH'], spot: ['SPOT', pct, 'WHERE IT IS HIT'], tone: STICK, decay: ['RING', null, 'HOW LONG IT RINGS'], noise: TICK },
  { tune: ['TUNE', null, 'PITCH'], spot: ['SPOT', pct, 'WHERE IT IS HIT'], tone: STICK, decay: ['RING', null, 'HOW LONG IT RINGS'], noise: TICK },
  { tune: ['TUNE', null, 'BIG TO SMALL SHELL'], spot: ['BACK', (b) => (b < 8 ? 'OFF' : pct(b)), 'SECOND HIT ON THE WAY BACK'], tone: ['HARD', pct, 'SOFT TO HARD BEANS'], decay: ['RING', null, 'HOW LONG THE SHAKE LASTS'], noise: ['BEANS', pct, 'FEW TO MANY BEANS'] },
].map((x) => ({ ...x, room: ROOM, pitch: BEND }));
/** The definition of a pad's knob as it is on this model: { k, label, def, fmt, max, about }. */
export function drumParam(model, key) {
  const d = DRUM_PARAMS.find((x) => x.k === key), r = REAL[model - DRUM_REAL]?.[key];
  if (key === 'make' && isRealDrum(model)) { const names = makeNames(model - DRUM_REAL); return { ...d, max: names.length - 1, fmt: (b) => names[Math.round(b)] ?? names[0], about: 'REAL DRUMS, THEN MACHINES' }; }
  if (!r) return d;
  return { ...d, label: r[0], fmt: r[1] ?? (key === 'decay' ? (b) => ms(drumRing(model, b) * 1000) : d.fmt), about: r[2] };
}
// knobs that do nothing: on a simulated drum, on the electric ones and samples
const DEAD_REAL = new Set(['ptime', 'wave']), DEAD_ELECTRIC = new Set(['spot', 'body', 'room', 'make']);
export const drumHas = (model, key) => !(isRealDrum(model) ? DEAD_REAL.has(key) || (key === 'pitch' && ![9, 10, 11, 15].includes(model)) || (key === 'body' && model > 15) : DEAD_ELECTRIC.has(key));
/** Pad amp envelope times in seconds (0 = off). */
export const drumAttack = (p) => (p.attack ? conv.time(p.attack) / 1000 : 0);
export const drumHold = (p) => (p.hold ? conv.time(p.hold) / 1000 : 0);
/** The knobs of the drum synth page: the eight that shape a drum most. P.TIME and RESO move with the picture's squares
 *  (js/screens/drumgraph.js), the others stand with the pad's envelopes (js/screens/envelope.js) and on INST. */
export const DRUM_LAYOUT = [
  ['tune', 'pitch', 'decay', 'level'],
  ['cutoff', 'drive', 'noise', 'tone'],
];
/** The eight of a simulated drum: which one, its pitch, ring and level, then what hits it where. SHELL, LOOSE ... stand with the pad's envelopes. */
const REAL_LAYOUT = [
  ['make', 'tune', 'decay', 'level'],
  ['spot', 'tone', 'noise', 'room'],
];
export const drumLayout = (model) => (isRealDrum(model) ? REAL_LAYOUT : DRUM_LAYOUT);

/* ---------------- sampler ---------------- */
const signed = (b, mid, unit = '') => `${b - mid >= 0 ? '+' : ''}${b - mid}${unit}`;
export const PLAY_MODES = ['FWD', 'REV', 'LOOP', 'REVLOOP'];
export const SLICE_COUNTS = [0, 4, 8, 16, 0];
/** SLICES FREE: the instrument's own slice points (inst.cuts, found at the hits, movable). */
export const SLICE_FREE = 4;
export const sliceCountOf = (inst) => (inst?.p?.slice === SLICE_FREE ? (inst.cuts?.length ?? 16) : SLICE_COUNTS[inst?.p?.slice] ?? 0);
export const SAMPLER_FILTERS = ['OFF', 'LP', 'HP', 'BP'];
export const SAMPLER_PARAMS = [
  en('play', 'PLAY', PLAY_MODES), en('slice', 'SLICES', ['OFF', '4', '8', '16', 'FREE']),
  p('start', 'START', 0, pct), p('length', 'LENGTH', 255, pct), p('loopst', 'LOOP ST', 0, pct),
  p('tune', 'TUNE', 24, (b) => signed(b, 24, 'ST'), 48), p('fine', 'FINE', 100, (b) => signed(b, 100, 'C'), 200),
  p('degrade', 'DEGRADE', 0, pct),
  en('fmode', 'FILTER', SAMPLER_FILTERS, 1), p('cutoff', 'CUTOFF', 255, (b) => hz(conv.cutoff(b))), p('reso', 'RESO', 0, pct),
  p('drive', 'DRIVE', 0, pct),
  p('a', 'ATTACK', 0, (b) => ms(conv.time(b))), p('d', 'DECAY', 160, (b) => ms(conv.time(b))),
  p('s', 'SUSTAIN', 255, pct), p('r', 'RELEASE', 60, (b) => ms(conv.time(b))),
  p('vol', 'VOLUME', 200, conv.db), p('pan', 'PAN', 128, (b) => (b === 128 ? 'C' : b < 128 ? `L${128 - b}` : `R${b - 128}`)),
  en('route', 'ROUTE', ROUTES),
];

/* ---------------- GRAIN: granular synthesis (js/audio/grain/) ----------------
   SOURCE is a sample, or a track of the song: its last moment, taken when the note begins (FREEZE ON) or followed
   while it plays (FREEZE OFF). GRAB says how long that moment is; a sample has SPEED instead of it. */
export const GRAIN_SOURCES = ['SAMPLE', ...Array.from({ length: 16 }, (_, i) => `TRACK ${i + 1}`)];
export const grainSize = (b) => 10 * 60 ** (b / 255);   // ms
export const grainRate = (b) => 120 ** (b / 255);       // grains a second
export const grainGrab = (b) => 0.05 * 100 ** (b / 255); // s
export const GRAIN_PARAMS = [
  en('src', 'SOURCE', GRAIN_SOURCES),
  p('pos', 'POSITION', 40, pct), p('size', 'SIZE', 155, (b) => ms(grainSize(b))), p('dens', 'DENSITY', 165, (b) => `${grainRate(b) < 10 ? grainRate(b).toFixed(1) : Math.round(grainRate(b))}/S`),
  p('spray', 'SPRAY', 40, pct), p('jitter', 'JITTER', 0, (b) => `±${Math.round((b / 255) ** 2 * 1200)}C`), p('spread', 'SPREAD', 130, pct),
  p('speed', 'SPEED', 144, (b) => `${Math.round(((b - 128) / 64) * 100)}%`), en('freeze', 'FREEZE', ['OFF', 'ON']), p('rev', 'REVERSE', 0, pct),
  p('grab', 'GRAB', 110, (b) => (grainGrab(b) < 1 ? ms(grainGrab(b) * 1000) : `${grainGrab(b).toFixed(1)}S`)),
  p('tune', 'TUNE', 24, (b) => signed(b, 24, 'ST'), 48),
  p('a', 'ATTACK', 90, (b) => ms(conv.time(b))), p('d', 'DECAY', 160, (b) => ms(conv.time(b))),
  p('s', 'SUSTAIN', 255, pct), p('r', 'RELEASE', 150, (b) => ms(conv.time(b))),
  p('cutoff', 'CUTOFF', 255, (b) => hz(Math.min(18000, conv.cutoff(b)))), p('reso', 'RESO', 0, pct),
  p('vol', 'VOLUME', 200, conv.db), p('pan', 'PAN', 128, (b) => (b === 128 ? 'C' : b < 128 ? `L${128 - b}` : `R${b - 128}`)),
  en('route', 'ROUTE', ROUTES),
];
/** The knobs the processor has under the same names (FREEZE as 0/1, the others 0..1). */
export const GRAIN_KNOBS = ['pos', 'size', 'dens', 'spray', 'jitter', 'spread', 'speed', 'freeze', 'rev', 'grab'];
/** What the page shows: GRAB belongs to a track, SPEED to a sample. */
export const grainParams = (inst) => GRAIN_PARAMS.filter((d) => d.k !== (inst.p.src ? 'speed' : 'grab'));

/* ---------------- SINGER: a voice that says and sings a text (js/vox/) ----------------
   A knob in the middle is "as this singer does it"; ROUGH, FALL and HEAD (head voice) begin at nothing. The processor has the
   knobs under the same names (SINGER_KNOBS, 0..1), so curves, macros and modulators reach them. */
export const TEXT_MAX = 480; // letters of a singer's text
export const SINGER_NAMES = ['SOUL F', 'EDGE F', 'SOUL M', 'VELVET M', 'CLEAR M', 'SMOKE M', 'CHOIR', 'CHOIR F', 'CHOIR M']; // (the choirs: js/vox/singers.js CHOIRS)
export const SINGER_MODES = ['SPEAK', 'RHYTHM', 'SING'];
export const SINGER_MOODS = ['NEUTRAL', 'SOULFUL', 'MELANCHOLIC', 'INTIMATE', 'AGGRESSIVE', 'EUPHORIC'];
export const SINGER_FLOWS = ['NOTES', 'STRAIGHT', 'OFFBEAT', 'TRIPLET', 'DOUBLE', 'SYNCOPE', 'LAZY'];
const own = (k, label) => p(k, label, 128, (b) => (b === 128 ? 'OWN' : signed(b, 128, '')));
export const SINGER_PARAMS = [
  en('voice', 'VOICE', SINGER_NAMES), en('mode', 'MODE', SINGER_MODES, 2),
  own('tension', 'TENSION'), own('breath', 'BREATH'), p('rough', 'ROUGH', 0, pct), own('bright', 'BRIGHT'), own('size', 'SIZE'), p('register', 'HEAD', 0, pct), own('power', 'POWER'),
  en('mood', 'MOOD', SINGER_MOODS), p('much', 'AMOUNT', 166, pct), en('second', 'SECOND', SINGER_MOODS), p('mix', 'BLEND', 0, pct),
  own('scoop', 'SCOOP'), p('fall', 'FALL', 0, pct), own('port', 'GLIDE'), own('vib', 'VIBRATO'), own('vibrate', 'VIB RATE'), own('vibdelay', 'VIB DELAY'), own('drift', 'DRIFT'),
  en('flow', 'FLOW', SINGER_FLOWS, 1), p('density', 'DENSITY', 85, (b) => (1 + b / 85).toFixed(1)), p('accent', 'ACCENT', 128, pct), p('swing', 'SWING', 0, pct), p('human', 'HUMANIZE', 60, pct),
  own('artic', 'ARTIC'), p('speed', 'SPEED', 128, (b) => `${Math.round(100 * 2 ** ((b - 128) / 128))}%`), en('breaths', 'BREATHS', ['OFF', 'SOFT', 'CLEAR'], 1),
  p('tune', 'TUNE', 24, (b) => signed(b, 24, 'ST'), 48),
  p('cutoff', 'CUTOFF', 255, (b) => hz(Math.min(18000, conv.cutoff(b)))), p('reso', 'RESO', 0, pct),
  p('vol', 'VOLUME', 200, conv.db), p('pan', 'PAN', 128, (b) => (b === 128 ? 'C' : b < 128 ? `L${128 - b}` : `R${b - 128}`)),
  en('route', 'ROUTE', ROUTES),
];
export const SINGER_KNOBS = ['tension', 'breath', 'rough', 'bright', 'size', 'register', 'power', 'much', 'mix', 'scoop', 'fall', 'port', 'vib', 'vibrate', 'vibdelay', 'drift'];

/* ---------------- MacrySyn: a macro oscillator in the spirit of Plaits ----------------
   One knob set for every model: HARMONICS, TIMBRE and MORPH shape the sound, COLOR is the low pass
   gate (0 = only a VCA, up = it also closes like a filter), DECAY its decay, DEGRADE fewer bits. */
export const MACRY_MODELS = ['VA', 'FOLD', 'FM', 'FORMANT', 'HARMONIC', 'CHORD', 'SWARM', 'NOISE'];
/** What HARMONIC, TIMBRE and MORPH do in each model. */
export const MACRY_ABOUT = [
  ['DETUNE', 'PULSE WIDTH', 'SAW TO SQUARE'], ['ASYMMETRY', 'FOLDS', 'SINE TO TRIANGLE'], ['RATIO', 'INDEX', 'ROUGHER MODULATOR'],
  ['FORMANT SHIFT', 'VOWEL', 'WIDTH'], ['WHICH PARTIALS', 'HOW MANY', 'ODD ONLY'], ['CHORD', 'INVERSION', 'SAW TO SQUARE'],
  ['DETUNE', 'OCTAVES', 'SAW TO SINE'], ['RESONANCE', 'FILTER', 'RAW NOISE'],
];
export const MACRY_CHORDS = ['OCT', '5TH', 'SUS4', 'MIN', 'MAJ', 'MIN7', 'MAJ7', 'DOM7', 'MIN9', '6/9'];
export const MACRY_PARAMS = [
  en('model', 'MODEL', MACRY_MODELS),
  p('harm', 'HARMONIC', 96, pct), p('timbre', 'TIMBRE', 128, pct), p('morph', 'MORPH', 64, pct),
  p('color', 'COLOR', 128, pct), p('decay', 'DECAY', 150, (b) => (b >= 255 ? 'HOLD' : ms(conv.time(b) * 2))),
  p('degrade', 'DEGRADE', 0, pct),
  p('tune', 'TUNE', 24, (b) => signed(b, 24, 'ST'), 48), p('glide', 'GLIDE', 0, (b) => ms(b * 4)),
  p('vol', 'VOLUME', 200, conv.db), p('pan', 'PAN', 128, (b) => (b === 128 ? 'C' : b < 128 ? `L${128 - b}` : `R${b - 128}`)),
  en('route', 'ROUTE', ROUTES),
];

/* ---------------- FM SYNTH: four sine operators ----------------
   ALGO wires them (which ones modulate which); a carrier's LEVEL is its loudness, a modulator's
   LEVEL its modulation depth. The modulators share one envelope (MOD DECAY, MOD SUST). */
export const FM_ALGOS = ['STACK', 'Y', 'PAIRS', '3 TO 1', '1 TO 3', 'BRANCH', 'ORGAN'];
// [modulator, target] pairs and the carriers of each algorithm (operators 1..4)
export const FM_WIRING = [
  { mods: [[4, 3], [3, 2], [2, 1]], car: [1] },
  { mods: [[4, 2], [3, 2], [2, 1]], car: [1] },
  { mods: [[4, 3], [2, 1]], car: [1, 3] },
  { mods: [[4, 1], [3, 1], [2, 1]], car: [1] },
  { mods: [[4, 1], [4, 2], [4, 3]], car: [1, 2, 3] },
  { mods: [[3, 2], [2, 1]], car: [1, 4] },
  { mods: [], car: [1, 2, 3, 4] },
];
export const FM_RATIOS = [0.5, 0.71, 1, 1.41, 1.5, 2, 2.5, 2.83, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16];
const ratio = (k, label, def) => p(k, label, def, (b) => `×${FM_RATIOS[b]}`, FM_RATIOS.length - 1);
export const FM_PARAMS = [
  en('algo', 'ALGO', FM_ALGOS),
  ratio('r1', 'RATIO 1', 2), p('l1', 'LEVEL 1', 220, pct),
  ratio('r2', 'RATIO 2', 2), p('l2', 'LEVEL 2', 120, pct),
  ratio('r3', 'RATIO 3', 5), p('l3', 'LEVEL 3', 60, pct),
  ratio('r4', 'RATIO 4', 2), p('l4', 'LEVEL 4', 0, pct),
  // operator 4 modulates itself: 0 = a pure sine, up to a near saw
  p('fb', 'FEEDBACK', 0, pct),
  p('mdec', 'MOD DEC', 150, (b) => ms(conv.time(b) * 2)), p('msus', 'MOD SUST', 80, pct),
  p('a', 'ATTACK', 0, (b) => ms(conv.time(b))), p('d', 'DECAY', 170, (b) => ms(conv.time(b))),
  p('s', 'SUSTAIN', 160, pct), p('r', 'RELEASE', 90, (b) => ms(conv.time(b))),
  // a low pass after the operators: wide open by default; CUTOFF modulation starts from here
  p('cutoff', 'CUTOFF', 255, (b) => hz(Math.min(18000, conv.cutoff(b)))), p('reso', 'RESO', 0, pct),
  p('tune', 'TUNE', 24, (b) => signed(b, 24, 'ST'), 48), p('glide', 'GLIDE', 0, (b) => ms(b * 4)),
  p('vol', 'VOLUME', 200, conv.db), p('pan', 'PAN', 128, (b) => (b === 128 ? 'C' : b < 128 ? `L${128 - b}` : `R${b - 128}`)),
  en('route', 'ROUTE', ROUTES),
];
/* ---------------- ACOUSTIC (physical modelling, js/audio/pm/) ----------------
   Model 0 remains the original TEST resonator for saved projects and regression tests.
   Models are appended only: saved MODEL indices must never be reordered. */
export const ACOUSTIC_MODELS = ['TEST', 'NYLON', 'STEEL', 'PIANO', 'MARIMBA', 'VIOLIN', 'CLARINET', 'TRUMPET', 'VIBES', 'CELLO', 'FLUTE', 'VOCAL', 'KALIMBA', 'GONG',
  'UPRIGHT', 'HANDPAN', 'HARP', 'SAX', 'HARMONICA', 'CELESTA', 'SITAR', 'DUDUK'];
export const ACOUSTIC_MODEL_IDS = ['test', 'nylon', 'steel', 'piano', 'marimba', 'violin', 'clarinet', 'trumpet', 'vibes', 'cello', 'flute', 'vocal', 'kalimba', 'gong',
  'bass', 'handpan', 'harp', 'sax', 'harmonica', 'celesta', 'sitar', 'duduk'];
export const VOCAL_MODEL = ACOUSTIC_MODEL_IDS.indexOf('vocal');
export const VOICES = ['SOLO MALE', 'SOLO FEMALE', 'CHOIR MALE', 'CHOIR FEMALE', 'CHOIR MIXED'];
export const VOWELS = ['A', 'E', 'I', 'O', 'U'];
const secs = (v) => (v < 1 ? `${Math.round(v * 1000)}MS` : `${v.toFixed(1)}S`);
const vocalShape = ARTICULATORS.map(([k,label,def]) =>
  p(k,label,def,def===128 ? b => signed(b,128,'') : pct));
export const ACOUSTIC_PARAMS = [
  en('model', 'MODEL', ACOUSTIC_MODELS),
  en('range', 'RANGE', ['FREE', 'NATURAL']),
  en('voice', 'VOICE', VOICES), en('vowel', 'VOWEL', VOWELS),
  en('cast', 'CAST', ['SOUL', 'VELVET', 'EDGE', 'AMBER', 'CLEAR', 'SMOKE']),
  p('hard', 'HARDNESS', 140, pct),
  p('decay', 'DECAY', 150, (b) => secs(0.05 * 160 ** (b / 255))),
  p('damp', 'DAMPING', 120, (b) => secs(0.02 * 100 ** (b / 255))),
  p('position', 'POSITION', 100, pct), p('body', 'BODY', 115, pct),
  p('pressure', 'PRESSURE', 170, pct), p('attack', 'ATTACK', 100, (b) => secs(0.005 * 80 ** (b / 255))),
  p('air', 'AIR', 45, pct), ...vocalShape, en('pedal', 'PEDAL', ['UP', 'DOWN']),
  p('cutoff', 'CUTOFF', 255, (b) => hz(Math.min(18000, conv.cutoff(b)))), p('reso', 'RESO', 0, pct),
  p('tune', 'TUNE', 24, (b) => signed(b, 24, 'ST'), 48), p('glide', 'GLIDE', 0, (b) => ms(b * 4)),
  p('vol', 'VOLUME', 200, conv.db), p('pan', 'PAN', 128, (b) => (b === 128 ? 'C' : b < 128 ? `L${128 - b}` : `R${b - 128}`)),
  en('route', 'ROUTE', ROUTES),
];
/** The model's knobs m0..m7 from the instrument's bytes (0..1). */
export const ACOUSTIC_KNOBS = ['hard', 'decay', 'damp', 'position', 'body', 'pressure', 'attack', 'air'];
// Only show controls the selected model actually uses; all values are still stored,
// so changing MODEL and returning to it is non-destructive.
const acousticControls = [
  ['hard', 'decay', 'damp'],
  ['hard', 'decay', 'damp', 'position', 'body'],
  ['hard', 'decay', 'damp', 'position', 'body'],
  ['hard', 'decay', 'damp', 'position', 'body', 'pedal'],
  ['hard', 'decay', 'position', 'body'],
  ['hard', 'damp', 'position', 'body', 'pressure', 'attack', 'air'],
  ['hard', 'damp', 'body', 'pressure', 'attack', 'air'],
  ['hard', 'damp', 'body', 'pressure', 'attack', 'air'],
  ['hard', 'decay', 'damp', 'position', 'body', 'pressure', 'attack', 'pedal'],
  ['hard', 'damp', 'position', 'body', 'pressure', 'attack', 'air'],
  ['hard', 'damp', 'body', 'pressure', 'attack', 'air'],
  null, // VOCAL has its own controls
  ['hard', 'decay', 'damp', 'position', 'body'],
  ['hard', 'decay', 'damp', 'position', 'body'],
  ['hard', 'decay', 'damp', 'position', 'body'],
  ['hard', 'decay', 'damp', 'position', 'body'],
  ['hard', 'decay', 'damp', 'position', 'body'],
  ['hard', 'damp', 'position', 'body', 'pressure', 'attack', 'air'],
  ['hard', 'damp', 'position', 'body', 'pressure', 'attack', 'air'],
  ['hard', 'decay', 'damp', 'position', 'body', 'pedal'],
  ['hard', 'decay', 'damp', 'position', 'body', 'pressure'],
  ['hard', 'damp', 'position', 'body', 'pressure', 'attack', 'air'],
];
export function acousticParams(model) {
  const keys = model === VOCAL_MODEL ? ACOUSTIC_KNOBS : acousticControls[model] ?? acousticControls[0];
  const labels = model === VOCAL_MODEL ? { hard: 'TONE', decay: 'HUMANIZE', damp: 'RELEASE', position: 'BREATH', body: 'TRACT', pressure: 'POWER', air: 'VIBRATO' }
    : model === 14 || model === 16 ? { hard: 'FINGER', position: 'PLUCK POS' }
    : model === 15 ? { hard: 'TOUCH', position: 'STRIKE', body: 'SHELL' }
    : model === 17 || model === 18 || model === 21 ? { hard: 'REED', position: model === 18 ? 'MOUTH' : 'LIPS', pressure: 'BREATH', damp: 'RELEASE' }
    : model === 19 ? { hard: 'HAMMER', position: 'STRIKE', body: 'BOX' }
    : model === 20 ? { hard: 'PICK', position: 'PLUCK POS', body: 'STRINGS', pressure: 'JAWARI' }
    : model === 12 ? { hard: 'THUMB', position: 'PLUCK POS', body: 'BOX' }
    : model === 13 ? { hard: 'MALLET', position: 'STRIKE', body: 'BLOOM' }
    : model === 8 ? { hard: 'MALLET', body: 'TUBES', pressure: 'TREMOLO', attack: 'MOTOR' }
    : model === 10 ? { hard: 'JET EDGE', pressure: 'BREATH', damp: 'RELEASE' }
    : model === 5 || model === 9 ? { hard: 'BOW SPD', position: 'BOW POS', pressure: 'PRESSURE', damp: 'RELEASE', air: 'VIBRATO' }
    : model === 6 ? { hard: 'REED', pressure: 'BREATH', damp: 'RELEASE' }
      : model === 7 ? { hard: 'LIP EDGE', pressure: 'BREATH', damp: 'RELEASE' }
        : model === 1 || model === 2 ? { hard: 'PICK', position: 'PLUCK POS' } : {};
  return ACOUSTIC_PARAMS.filter(d => {
    if (d.k === 'range') return model !== 0;
    if (d.k === 'voice' || d.k === 'vowel' || d.k === 'cast' || vocalShape.includes(d)) return model === VOCAL_MODEL;
    return !(ACOUSTIC_KNOBS.includes(d.k) || d.k === 'pedal') || keys.includes(d.k);
  }).map(d => {
    if (model === VOCAL_MODEL && d.k === 'decay') return { ...d, label: labels.decay, fmt: pct };
    if (model === VOCAL_MODEL && d.k === 'air') return { ...d, label: labels.air, fmt: b => Math.round(45 * b / 255) + 'CT' };
    if (model === 8 && d.k === 'attack') return { ...d, label: 'MOTOR', fmt: b => (0.5 + 7.5 * b / 255).toFixed(1) + 'HZ' };
    if ((model === 5 || model === 9) && d.k === 'air') return { ...d, label: 'VIBRATO', fmt: b => Math.round(30 * b / 255) + 'CT' };
    return labels[d.k] ? { ...d, label: labels[d.k] } : d;
  });
}
export const ACOUSTIC_ABOUT = [
  'TEST MODAL RESONATOR', 'CLASSICAL GUITAR', 'WESTERN GUITAR',
  'GRAND PIANO', 'WOODEN BARS, SOFT MALLET',
  'BOWED VIOLIN', 'CLARINET', 'TRUMPET',
  'VIBRAPHONE WITH MOTOR TREMOLO', 'BOWED CELLO', 'FLUTE',
  'SOLO VOICE',
  'THUMB PIANO WITH A WOODEN BOX',
  'GONG THAT SWELLS AND RINGS LONG',
  'DOUBLE BASS, PLUCKED', 'STEEL HANDPAN, PLAYED BY HAND',
  'CONCERT HARP', 'SAXOPHONE',
  'HARMONICA', 'CELESTA: SMALL BELLS WITH KEYS',
  'SITAR WITH RINGING OPEN STRINGS', 'ARMENIAN DUDUK, SOFT AND WARM',
];

/** Base cutoff and resonance of the FM SYNTH and the drum kit bus (18 kHz at FF: the old open filter). */
export const lowpassHz = (b) => Math.min(18000, conv.cutoff(b));
export const lowpassQ = (b) => 0.5 + (b / 255) * 19.5;
// the drum kit's own filter over all pads (INST, row FILTER)
export const KIT_FILTER = [p('cutoff', 'CUT', 255, (b) => hz(lowpassHz(b))), p('reso', 'RES', 0, pct)];

/* ---------------- master and project ---------------- */
export const MASTER_PARAMS = [
  p('comp', 'COMP AMT', 110, pct), p('rel', 'COMP REL', 60, (b) => ms(20 + b * 3)),
  p('size', 'REV SIZE', 120, (b) => `${(0.3 + (b / 255) * 4).toFixed(1)}S`), p('verb', 'REV MIX', 40, pct),
  p('vol', 'MASTER', 200, conv.db),
];

export function defaults(params) {
  return Object.fromEntries(params.map((x) => [x.k, x.def]));
}
