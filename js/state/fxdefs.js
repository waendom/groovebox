// Effect catalogue for the per-channel effect slots. Inspired by the range of a performance
// sampler's effect list, with our own names and designs. Each effect has three controls,
// stored as bytes (or small enum indexes) like every other parameter.
import { conv, LFO_DIVS, LFO_STEPS } from './schema.js';

const ms = (v) => (v < 1000 ? `${Math.round(v)}MS` : `${(v / 1000).toFixed(1)}S`);
const hz = (v) => (v < 1000 ? `${Math.round(v)}HZ` : `${(v / 1000).toFixed(1)}K`);
const pct = (b) => `${Math.round((b / 255) * 100)}%`;
const semis = (n) => `${n > 0 ? '+' : ''}${n}ST`;

const c = (k, label, def, fmt, max = 255) => ({ k, label, def, fmt, max });
const e = (k, label, labels, def = 0) => ({ k, label, def, fmt: (v) => labels[v], max: labels.length - 1, enumLabels: labels });

export const DELAY_DIVS = ['1/32', '1/16', '1/16D', '1/8', '1/8D', '1/4', '3/8', '1/2'];
export const DELAY_STEPS = [0.5, 1, 1.5, 2, 3, 4, 6, 8];
export const LOOP_DIVS = ['1/32', '1/16', '1/8', '1/4', '1/2', '1 BAR'];
export const LOOP_STEPS = [0.5, 1, 2, 4, 8, 16];
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/* converters shared with the audio side */
export const fxConv = {
  wahFreq: (b) => 150 * 2 ** (b / 64),                 // 150 Hz .. 2.4 kHz
  echoTime: (b) => 30 * 2 ** (b / 50),                 // 30 ms .. 1 s
  downTime: (b) => 50 * 2 ** (b / 40),                 // 50 ms .. 4 s
  gateLen: (b) => 80 + (b / 255) * 520,                // 80 .. 600 ms
  verbLen: (b) => 0.4 + (b / 255) * 4.6,               // 0.4 .. 5 s
  crushStep: (b) => 1 + (b / 255) ** 2 * 39,           // sample-and-hold factor
  bits: (b) => Math.round(2 + (b / 255) * 14),         // 2 .. 16 bit
  eqDb: (b) => ((b - 128) / 128) * 15,
  isoDb: (b) => (b < 200 ? (b === 0 ? -60 : -40 + (b / 200) * 40) : ((b - 200) / 55) * 6),
  ringFreq: (b) => 20 * 2 ** ((b / 255) * 9),
  resoRoot: (b) => 55 * 2 ** ((b / 255) * 5),
};

const isoFmt = (b) => (b === 0 ? '-INF' : b < 200 ? `${Math.round(fxConv.isoDb(b))}DB` : `+${fxConv.isoDb(b).toFixed(1)}DB`);
const eqFmt = (b) => { const d = fxConv.eqDb(b); return `${d >= 0 ? '+' : ''}${d.toFixed(1)}DB`; };
const cut = (def = 170) => c('cut', 'CUTOFF', def, (b) => hz(conv.cutoff(b)));
const tone = (def = 170) => c('tone', 'TONE', def, (b) => hz(conv.cutoff(b)));
const mix = (def = 255) => c('mix', 'MIX', def, pct);
const fb = (def = 120, label = 'FEEDBACK') => c('fb', label, def, pct);
const lfoRate = (def) => e('rate', 'RATE', LFO_DIVS, def);

/** 16-step gate patterns for the slicer. */
export const SLICES = [
  'x.x.x.x.x.x.x.x.', 'xxx.xxx.xxx.xxx.', 'x..x..x.x..x..x.', 'xx.x.xx.xx.x.xx.',
  'x.xx.xx.x.xx.xx.', 'xxxx....xxxx....', 'x...x...x...x...', 'xx..xx..xx..xx..',
  'x.x..x.xx.x..x.x', 'xxx.x.x.xxx.x.x.', 'x..xx..xx..xx..x', 'xxxxxx..xxxx.x..',
  'x.xxx.xxx.xxx.xx', 'xx.x.x.xx.x.x.x.', 'x...xx..x.x.xx..', 'xxxxxxx.x.x.x.x.',
];

export const FX_DEFS = {
  /* ---- filter ---- */
  filterdrive: { name: 'FILTER DRIVE', cat: 'FILTER', about: 'DARKENS THE SOUND AND WARMS IT UP', ctrl: [cut(170), c('reso', 'RESO', 90, pct), c('drive', 'DRIVE', 130, pct)] },
  multifilter: { name: 'MULTI FILTER', cat: 'FILTER', about: 'STEEP FILTER: TAKES OUT HIGHS OR LOWS', ctrl: [e('mode', 'MODE', ['LP', 'BP', 'HP']), cut(200), c('reso', 'RESO', 60, pct)] },
  wobble: { name: 'WOBBLE', cat: 'FILTER', about: 'FILTER THAT OPENS AND CLOSES IN TIME', ctrl: [lfoRate(4), c('depth', 'DEPTH', 170, pct), c('reso', 'RESO', 120, pct)] },
  isolator: { name: 'ISOLATOR', cat: 'FILTER', about: 'TURNS LOWS, MIDS OR HIGHS OFF, LIKE A DJ', ctrl: [c('low', 'LOW', 200, isoFmt), c('mid', 'MID', 200, isoFmt), c('high', 'HIGH', 200, isoFmt)] },
  eq: { name: 'EQUALIZER', cat: 'FILTER', about: 'LOWS, MIDS AND HIGHS, UP TO 15 DB', ctrl: [c('low', 'LOW', 128, eqFmt), c('mid', 'MID', 128, eqFmt), c('high', 'HIGH', 128, eqFmt)] },
  touchwah: { name: 'TOUCH WAH', cat: 'FILTER', about: 'LOUD NOTES OPEN THE FILTER, LIKE A WAH', ctrl: [c('sens', 'SENS', 150, pct), c('freq', 'FREQ', 90, (b) => hz(fxConv.wahFreq(b))), c('reso', 'RESO', 150, pct)] },
  /* ---- drive and lo-fi ---- */
  saturator: { name: 'SATURATOR', cat: 'DRIVE', about: 'WARM, GENTLE DRIVE', ctrl: [c('drive', 'DRIVE', 110, pct), tone(200), mix()] },
  overdrive: { name: 'OVERDRIVE', cat: 'DRIVE', about: 'LIKE A GUITAR AMP, STRONG IN THE MIDS', ctrl: [c('drive', 'DRIVE', 120, pct), tone(160), c('level', 'LEVEL', 170, conv.db)] },
  distortion: { name: 'DISTORTION', cat: 'DRIVE', about: 'HARD, LOUD AND BUZZY', ctrl: [c('drive', 'DRIVE', 140, pct), tone(150), c('level', 'LEVEL', 140, conv.db)] },
  crusher: { name: 'CRUSHER', cat: 'LO-FI', about: 'ROUGH AND DIGITAL, LIKE OLD GAMES', ctrl: [c('rate', 'RATE', 120, (b) => hz(44100 / fxConv.crushStep(b))), c('bits', 'BITS', 140, (b) => `${fxConv.bits(b)}BIT`), mix()] },
  lofi: { name: 'LO-FI', cat: 'LO-FI', about: 'LIKE AN OLD SAMPLER: GRAINY AND DULL', ctrl: [c('bits', 'BITS', 160, (b) => `${fxConv.bits(b)}BIT`), tone(140), mix()] },
  vinyl: { name: 'VINYL SIM', cat: 'LO-FI', about: 'LIKE A RECORD: CRACKLE, UNSTEADY PITCH', ctrl: [tone(150), c('crackle', 'CRACKLE', 110, pct), c('wow', 'WOW', 80, pct)] },
  cassette: { name: 'CASSETTE', cat: 'LO-FI', about: 'LIKE A TAPE: SOFT HIGHS, HISS, WOBBLE', ctrl: [tone(160), c('hiss', 'HISS', 70, pct), c('age', 'AGE', 100, pct)] },
  /* ---- modulation ---- */
  chorus: { name: 'CHORUS', cat: 'MOD', about: 'WIDER, AS IF SEVERAL PLAYED TOGETHER', ctrl: [c('rate', 'RATE', 60, (b) => `${(0.05 + (b / 255) * 4).toFixed(2)}HZ`), c('depth', 'DEPTH', 120, pct), mix(140)] },
  ensemble: { name: 'ENSEMBLE', cat: 'MOD', about: 'WIDE, LIKE AN OLD STRING MACHINE', ctrl: [e('mode', 'MODE', ['I', 'II', 'I+II']), c('depth', 'DEPTH', 200, pct), mix(200)] },
  flanger: { name: 'FLANGER', cat: 'MOD', about: 'SWEEPS LIKE A PASSING JET', ctrl: [c('rate', 'RATE', 40, (b) => `${(0.03 + (b / 255) * 3).toFixed(2)}HZ`), c('depth', 'DEPTH', 180, pct), fb(150)] },
  phaser: { name: 'PHASER', cat: 'MOD', about: 'A SOFT, SWIRLING SWEEP', ctrl: [c('rate', 'RATE', 50, (b) => `${(0.03 + (b / 255) * 4).toFixed(2)}HZ`), c('depth', 'DEPTH', 200, pct), c('reso', 'RESO', 100, pct)] },
  tremolo: { name: 'TREMOLO/PAN', cat: 'MOD', about: 'MOVES VOLUME OR PAN IN TIME', ctrl: [e('mode', 'MODE', ['TREM', 'PAN']), lfoRate(8), c('depth', 'DEPTH', 200, pct)] },
  slicer: { name: 'SLICER', cat: 'MOD', about: 'CHOPS THE SOUND INTO A RHYTHM', ctrl: [c('pat', 'PATTERN', 0, (v) => SLICES[v].replace(/x/g, '■').replace(/\./g, '·').slice(0, 8), 15), e('step', 'STEP', ['1/16', '1/32', '1/8']), c('depth', 'DEPTH', 255, pct)] },
  ringmod: { name: 'RING MOD', cat: 'MOD', about: 'METALLIC, LIKE BELLS OR ROBOTS', ctrl: [c('freq', 'FREQ', 120, (b) => hz(fxConv.ringFreq(b))), c('fine', 'FINE', 128, (b) => `${b - 128 >= 0 ? '+' : ''}${b - 128}`), mix(180)] },
  /* ---- pitch ---- */
  pitch: { name: 'PITCH SHIFT', cat: 'PITCH', about: 'HIGHER OR LOWER BY UP TO AN OCTAVE', ctrl: [c('pitch', 'PITCH', 19, (v) => semis(v - 12), 24), fb(0), mix()] },
  downer: { name: 'DOWNER', cat: 'PITCH', about: 'THE PITCH SINKS WHEN YOU TURN IT ON', ctrl: [c('depth', 'DEPTH', 12, (v) => semis(-v), 24), c('time', 'TIME', 120, (b) => ms(fxConv.downTime(b))), tone(160)] },
  reverse: { name: 'REVERSE', cat: 'PITCH', about: 'PLAYS SHORT PIECES BACKWARDS', ctrl: [e('len', 'LENGTH', ['1/16', '1/8', '1/4', '1/2'], 1), fb(0), mix()] },
  /* ---- space and time ---- */
  syncdelay: { name: 'SYNC DELAY', cat: 'TIME', about: 'ECHO IN TIME WITH THE SONG', ctrl: [c('time', 'TIME', 3, (b) => DELAY_DIVS[b], 7), fb(110), mix(90)] },
  pingpong: { name: 'PING PONG', cat: 'TIME', about: 'ECHO THAT JUMPS LEFT AND RIGHT', ctrl: [c('time', 'TIME', 3, (b) => DELAY_DIVS[b], 7), fb(130), mix(100)] },
  tapeecho: { name: 'TAPE ECHO', cat: 'TIME', about: 'WARM ECHO. TURNING TIME BENDS THE PITCH', ctrl: [c('time', 'TIME', 128, (b) => ms(fxConv.echoTime(b))), fb(130), mix(110)] },
  cloud: { name: 'CLOUD DELAY', cat: 'TIME', about: 'SOFT, BLURRED ECHOES', ctrl: [c('size', 'SIZE', 150, pct), fb(170), mix(120)] },
  reverb: { name: 'REVERB', cat: 'TIME', about: 'FROM A SMALL ROOM TO A LARGE HALL', ctrl: [c('size', 'SIZE', 120, (b) => `${fxConv.verbLen(b).toFixed(1)}S`), tone(170), mix(90)] },
  gated: { name: 'GATED REVERB', cat: 'TIME', about: '80S DRUM REVERB THAT STOPS SUDDENLY', ctrl: [c('len', 'LENGTH', 110, (b) => ms(fxConv.gateLen(b))), tone(190), mix(110)] },
  resonator: { name: 'RESONATOR', cat: 'TIME', about: 'MAKES THE SOUND RING LIKE A METAL TUBE', ctrl: [c('root', 'ROOT', 100, (b) => hz(fxConv.resoRoot(b))), fb(160, 'RING'), mix(140)] },
  chordreso: { name: 'CHORD RESO', cat: 'TIME', about: 'RINGS ON A NOTE, ITS FIFTH AND OCTAVE', ctrl: [e('note', 'NOTE', NOTE_NAMES), fb(200, 'RING'), mix(140)] },
  /* ---- granular (js/audio/grain/processor.js) ---- */
  graincloud: { name: 'GRAIN CLOUD', cat: 'GRAIN', about: 'TURNS THE SOUND INTO A CLOUD OF GRAINS', ctrl: [c('size', 'SIZE', 120, (b) => ms(20 * 25 ** (b / 255))), c('scatter', 'SCATTER', 90, pct), mix(150)] },
  grainhold: { name: 'GRAIN FREEZE', cat: 'GRAIN', about: 'FREEZES THE MOMENT YOU TURN IT ON', ctrl: [c('len', 'LENGTH', 110, (b) => ms(40 * 40 ** (b / 255))), c('motion', 'MOTION', 70, pct), mix()] },
  grainbeat: { name: 'GRAIN BEAT', cat: 'GRAIN', about: 'PLAYS SMALL PIECES OF THE SOUND IN TIME', ctrl: [c('rate', 'RATE', 1, (b) => DELAY_DIVS[b], 7), c('size', 'SIZE', 150, pct), c('vary', 'VARY', 90, pct)] },
  graindelay: { name: 'GRAIN DELAY', cat: 'GRAIN', about: 'ECHOES THAT CLIMB OR FALL IN PITCH', ctrl: [c('time', 'TIME', 3, (b) => DELAY_DIVS[b], 7), c('pitch', 'PITCH', 19, (v) => semis(v - 12), 24), fb(120)] },
  /* ---- performance ---- */
  looper: { name: 'LOOPER', cat: 'PERFORM', about: 'REPEATS A SHORT PIECE WHILE IT IS ON', ctrl: [c('len', 'LENGTH', 2, (b) => LOOP_DIVS[b], 5), c('decay', 'DECAY', 230, pct), mix()] },
  stutter: { name: 'STUTTER', cat: 'PERFORM', about: 'REPEATS SMALL PIECES AT RANDOM', ctrl: [e('len', 'LENGTH', ['1/32', '1/16', '1/8'], 1), c('amount', 'AMOUNT', 160, pct), mix()] },
  tapestop: { name: 'TAPE STOP', cat: 'PERFORM', about: 'TURN IT ON: THE SOUND SLOWS TO A STOP', ctrl: [e('time', 'TIME', ['1/8', '1/4', '1/2', '1 BAR'], 2), tone(200), mix()] },
  backspin: { name: 'BACKSPIN', cat: 'PERFORM', about: 'TURN IT ON: SPINS BACK LIKE A RECORD', ctrl: [e('time', 'TIME', ['1/8', '1/4', '1/2'], 1), c('speed', 'SPEED', 150, pct), mix()] },
  /* ---- dynamics ---- */
  compressor: { name: 'COMPRESSOR', cat: 'DYN', about: 'EVENS OUT LOUD AND SOFT', ctrl: [c('amount', 'AMOUNT', 140, pct), c('rel', 'RELEASE', 80, (b) => ms(20 + b * 3)), mix()] },
  sidechain: { name: 'SIDECHAIN', cat: 'DYN', about: 'GETS QUIETER WHEN ANOTHER TRACK PLAYS', ctrl: [{ ...e('src', 'SOURCE', Array.from({ length: 16 }, (_, i) => `T${i + 1}`)), tracks: true }, c('depth', 'DEPTH', 200, pct), c('rel', 'RELEASE', 70, (b) => ms(30 + b * 3))] },
};

export const FX_ORDER = Object.keys(FX_DEFS);
export const TAPESTOP_STEPS = [2, 4, 8, 16];
export const BACKSPIN_STEPS = [2, 4, 8];
export const REVERSE_STEPS = [1, 2, 4, 8];
export const STUTTER_STEPS = [0.5, 1, 2];
export const SLICER_STEPS = [1, 0.5, 2];
export { LFO_STEPS };

export const fxDefaults = (type) => FX_DEFS[type].ctrl.map((x) => x.def);

/** One effect slot: its type, on/off and the control values of every type used so far. */
export function fxSlot(type, on = false, values = null) {
  return { type, on, params: { [type]: values ? [...values] : fxDefaults(type) } };
}
export function slotValues(slot) {
  if (!slot.params[slot.type]) slot.params[slot.type] = fxDefaults(slot.type);
  return slot.params[slot.type];
}

/**
 * 8 tracks, the master and the live input, two slots each (A, B). A track grows C and D while its macros need
 * effects of their own (macropresets.js), behind A and B, which stay the player's.
 */
export const SLOT = 'ABCD', OWN = 2;
export const MASTER_CH = 8;
export const INPUT_CH = 9;
export const CHANNELS = 10;
/** Behind them, only in songs that have them: the groups A..D (groups.js) and the tracks of bank B. */
export const GROUPS = 4, GROUP_CH = 10, BANK_CH = GROUP_CH + GROUPS;
/** The channel of a track, and the track of a channel (null: it is none). */
export const chOf = (tr) => (tr < 8 ? tr : tr - 8 + BANK_CH);
export const trackOf = (c) => (c < 8 ? c : c >= BANK_CH ? c - BANK_CH + 8 : null);
export const chLabel = (c) => (c === MASTER_CH ? 'MASTER' : c === INPUT_CH ? 'INPUT' : c >= GROUP_CH && c < BANK_CH ? `GROUP ${'ABCD'[c - GROUP_CH]}` : `T${trackOf(c) + 1}`);
export function defaultSlots(ch) {
  if (ch === MASTER_CH) return [fxSlot('isolator'), fxSlot('tapestop')];
  if (ch === INPUT_CH) return [fxSlot('compressor'), fxSlot('reverb')];
  return [fxSlot('filterdrive'), fxSlot('syncdelay')];
}
export function defaultFx() {
  return Array.from({ length: CHANNELS }, (_, ch) => ({ slots: defaultSlots(ch) }));
}
/** Motion lanes: slot A/B x control 1-3. */
export const MOTION_KEYS = ['A0', 'A1', 'A2', 'B0', 'B1', 'B2'];
export const motionLabel = (k) => `${k[0]}${+k[1] + 1}`;
