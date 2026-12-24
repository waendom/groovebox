// How a musician plays, whatever the instrument sounds like. A profile knows no preset and no other
// player: who listens to whom belongs to the band (styles.js), what an instrument can do to setup.js.
//
// A grid is a line of digits, one per 16th (16 or 32 of them): '9' nearly always, '5' every second time,
// '.' hardly ever. Swung eighths stand on the step after the straight place (3, 7, 11, 15) and SW8 pulls
// them back to where they belong; SW16 delays every second 16th. Times are 1/96 of a step.
//
// from: DESIGNED (made for this band), SOURCES (a rule taken from published sources, refs name them in
// tools/learn/SOURCES.md), MEASURED (numbers estimated from recorded events by tools/learn). Nothing here
// is a transcription, and no profile is "the" player that a source is about.
import { LEARNED } from './learned.js';

export const PROFILE_VERSION = 1;
export const ROLES = ['DRUMS', 'PERC', 'BASS', 'KEYS', 'GUITAR', 'PAD', 'STRINGS', 'ARP', 'LEAD', 'WINDS', 'TEXTURE'];
/** What plays a role: which part of the code decides (engines in drums.js, bass.js, keys.js, lead.js, cloud.js). */
export const ENGINE = {
  DRUMS: 'drums', PERC: 'drums', BASS: 'bass', KEYS: 'keys', GUITAR: 'keys', PAD: 'pad', STRINGS: 'pad', ARP: 'arp', LEAD: 'lead', WINDS: 'lead', TEXTURE: 'cloud',
};
/** Who decides first inside a window: those who lead, then the pulse, then the harmony. */
export const ORDER = ['LEAD', 'WINDS', 'DRUMS', 'PERC', 'BASS', 'KEYS', 'GUITAR', 'ARP', 'PAD', 'STRINGS', 'TEXTURE'];
/** The knobs of a player: 0..100, FEEL -50 (behind) .. 50 (ahead). */
export const KNOBS = { auto: 70, feel: 0, human: 40, skill: 60, energy: 55, expr: 50, vari: 35 };

const D = 'DESIGNED', S = 'SOURCES';
const list = [
  /* ---------- drums: k kick, s snare, g ghost notes on the snare, h hat, o open hat, r ride, c percussion, p rim ---------- */
  { id: 'swing', role: 'DRUMS', name: 'RIDE SWING', about: 'RIDE CARRIES THE TIME, SNARE TALKS BACK', from: S, refs: ['SWING'],
    sw8: 1, lag: 0, human: 5, loop: 4,
    k: '2..1.1..2..1.1..', s: '...1...2...2...2', g: '...2.1.3...3.1.3', h: '....9.......9...', r: '9...9..89...9..8',
    vel: { k: .34, s: .42, g: .2, h: .42, r: .62 }, fill: ['...x', '.x.x', 'x..x'], voices: 'sg', answer: 's' },
  { id: 'loose', role: 'DRUMS', name: 'LOOSE RIDE', about: 'BREAKS THE RIDE UP AND ANSWERS OFTEN', from: S, refs: ['MILESQ', 'EVANSTRIO'],
    sw8: 1, lag: -3, human: 7, loop: 4,
    k: '1..2.2..1..3.2..', s: '...2.1.3...2.2.3', g: '.1.3.1.3.1.3.2.3', h: '....4....2..5...', r: '8..36..67..45..6',
    vel: { k: .42, s: .5, g: .24, h: .36, r: .6 }, fill: ['x.xx', '.xxx', 'x..x', 'xx.x'], voices: 'sgt', answer: 's' },
  { id: 'one', role: 'DRUMS', name: 'ON THE ONE', about: 'HEAVY ONE, BUSY SIXTEENTHS AROUND IT', from: S, refs: ['BOOTSY'],
    sw16: .12, lag: 1, human: 4, loop: 2,
    k: '9..2..6...7..2..9..1..5.2.72..4.', s: '....9.......9.......9.......9..2', g: '.2.3...4.4.2.3.3.2.3...4.4.3.2.4', h: '9595959595959595', o: '..............3...............5.',
    vel: { k: .9, s: .86, g: .2, h: .46, o: .5 }, fill: ['x.xx', 'xxxx', '.xxx'], voices: 'st', answer: 'g' },
  { id: 'pocket', role: 'DRUMS', name: 'DEEP POCKET', about: 'PLAIN BACKBEAT, NOTHING IN ITS WAY', from: S, refs: ['MGS'],
    sw16: .06, lag: 4, human: 4, loop: 2,
    k: '9.....3.8.4.....9.....4.8.....2.', s: '....9.......9...', g: '.......1.......2', h: '9.8.9.8.9.8.9.8.', c: '....5.......5...',
    vel: { k: .82, s: .84, g: .16, h: .44, c: .4 }, fill: ['x.x.', '..xx', 'x.xx'], voices: 'st', answer: 's' },
  { id: 'dusty', role: 'DRUMS', name: 'DUSTY BOOM', about: 'LAZY KICKS, EARLY SNARE, LONG LOOP', from: S, refs: ['DILLA'],
    sw16: .5, lag: 5, human: 6, loop: 2, late: { k: 7, s: -9, h: 0 },
    k: '9..2...6..8..2..9.....2..58...4.', s: '....9.......9...', g: '.......2.1.....3', h: '9.8.9.8.9.8.9.83', o: '...............................3',
    vel: { k: .88, s: .82, g: .18, h: .42, o: .38 }, fill: ['..x.', 'x..x', '.x.x'], voices: 'sk', answer: 'g' },
  { id: 'four', role: 'DRUMS', name: 'FOUR FLOOR', about: 'STEADY KICK, LAYERS COME AND GO', from: S, refs: ['UR'],
    lag: 0, human: 1, loop: 4,
    k: '9...9...9...9...', s: '....4.......5...', h: '4.6.4.6.4.6.4.6.', o: '..9...9...9...9.', c: '3.5333533.533.53', p: '...2..3....2..3.',
    vel: { k: .95, s: .6, h: .34, o: .56, c: .3, p: .36 }, fill: ['x.xx', '...x', 'xxxx'], voices: 'cp', answer: 'p' },
  { id: 'break', role: 'DRUMS', name: 'CUT BREAKS', about: 'HALF-TIME WEIGHT UNDER FAST HANDS', from: S, refs: ['REPRAZENT'],
    sw16: .1, lag: 0, human: 3, loop: 2,
    k: '9.........82....9..3......8..3..', s: '....9.......9.......9.......9..3', g: '.......5.4.....3.......5.5....45', h: '9.7.9.7.9.7.9.7.', r: '................9.7.9.7.9.7.9.7.',
    vel: { k: .92, s: .9, g: .28, h: .44, r: .34 }, fill: ['x.xx', 'xxxx', 'xx.x'], voices: 'sg', answer: 'g' },
  { id: 'drop', role: 'DRUMS', name: 'ONE DROP', about: 'THE ONE STAYS EMPTY, WEIGHT ON THREE', from: S, refs: ['SLYROBBIE'],
    sw16: .3, lag: 4, human: 4, loop: 2,
    k: '........9...............9.....2.', p: '........9...............9.......', g: '...2......2...3.', h: '9.6.9.6.9.6.9.6.', o: '......2.......4.',
    vel: { k: .9, p: .72, g: .24, h: .42, o: .42 }, fill: ['x.x.', '..xx', 'x..x'], voices: 'pt', answer: 'p' },
  { id: 'cycle', role: 'DRUMS', name: 'FOUR LIMBS', about: 'INTERLOCKED CYCLES, NO BACKBEAT WALL', from: S, refs: ['TALLEN'],
    sw16: .16, lag: 1, human: 5, loop: 2,
    k: '7..2..7...6..2..3.6...7...6...4.', s: '....3..5....5.......2..5....6..3', g: '.3.4.2.3.4.3.2.4', h: '9.5.9.59.59.5.9.', o: '......4.......5.',
    vel: { k: .7, s: .56, g: .22, h: .46, o: .5 }, fill: ['x.xx', '.xx.', 'x..x'], voices: 'st', answer: 's' },
  { id: 'church', role: 'DRUMS', name: 'CHURCH SHUFFLE', about: 'TRIPLET SHUFFLE, LIFTS WITH THE SINGER', from: D,
    sw8: 1, ratio: 2, lag: 2, human: 5, loop: 2,
    k: '9..3...59..4...3', s: '....9.......9...', g: '...2...3...2...4', h: '9..79..79..79..7', c: '....7.......7...',
    vel: { k: .8, s: .82, g: .2, h: .44, c: .5 }, fill: ['x..x', 'x.xx', '.x.x'], voices: 'st', answer: 's' },

  /* ---------- percussion ---------- */
  { id: 'clave', role: 'PERC', name: 'CLAVE SEAT', about: 'THE KEY RHYTHM AND LITTLE ELSE', from: S, refs: ['SON'],
    lag: 0, human: 3, loop: 2, p: '9..9..9...9.9...', c: '..3...4...3...5...3...4...3.5...', vel: { p: .6, c: .36 }, fill: ['x..x', '.x.x'], voices: 'c', answer: 'c' },
  { id: 'tumble', role: 'PERC', name: 'HAND DRUMS', about: 'OPEN TONES WHERE THE KICK IS NOT', from: D,
    lag: 2, human: 5, loop: 2, sw16: .12, c: '3.2.7.2.3.5.7788', p: '...2.......2....', vel: { c: .52, p: .36 }, fill: ['xx.x', 'x.xx', 'xxxx'], voices: 'c', answer: 'c' },
  { id: 'shake', role: 'PERC', name: 'SHAKER 16', about: 'EVEN SIXTEENTHS WITH A MOVING ACCENT', from: D,
    lag: 0, human: 2, loop: 1, c: '9696969696969696', vel: { c: .32 }, fill: ['xxxx'], voices: 'c', answer: 'c' },

  /* ---------- bass. iv: weight of a repeat, a step, a third, a fourth or fifth, a sixth or seventh, an octave ---------- */
  { id: 'walker', role: 'BASS', name: 'WALKER', about: 'QUARTERS THAT WALK INTO EVERY CHANGE', from: S, refs: ['BASIE'],
    grid: '9..19..19..19..2', sw8: 1, lag: -2, human: 4, loop: 4, len: .92, lo: 28, hi: 52,
    root: .9, appr: 1, line: .9, riff: .1, iv: [.15, 1, .55, .4, .1, .15], dead: 0, glide: .02, vel: .66 },
  { id: 'talker', role: 'BASS', name: 'FREE TALKER', about: 'BROKEN TIME, HIGH ANSWERS, REAL RESTS', from: S, refs: ['EVANSTRIO', 'LAFARO'],
    grid: '8..2.3.52..534.5', sw8: 1, lag: -3, human: 7, loop: 4, len: .85, lo: 33, hi: 62,
    root: .5, appr: .6, line: .5, riff: .15, iv: [.1, .8, .8, .7, .3, .3], dead: 0, glide: .12, rest: .22, vel: .62 },
  { id: 'theone', role: 'BASS', name: 'THE ONE', about: 'LANDS ON ONE, THEN PLAYS AROUND IT', from: S, refs: ['BOOTSY'],
    grid: '9..3..52.35..24.9..1.4.4..5.2.53', sw16: .12, lag: 1, human: 4, loop: 2, len: .5, lo: 28, hi: 50,
    root: 1, appr: .4, line: .2, riff: .85, iv: [.5, .5, .3, .7, .55, 1], dead: .18, glide: .06, vel: .8, one: 1 },
  // the same rule in a band that leaves more room: the first beat stays, everything else is looser
  { id: 'rubber', role: 'BASS', name: 'RUBBER ONE', about: 'STILL ON ONE, THEN SLIDES AND LONG NOTES', from: S, refs: ['BOOTSY'],
    grid: '9..2...4.3..2.5.9....3..5.2.6.4.', sw16: .16, lag: 4, human: 5, loop: 4, len: .9, lo: 28, hi: 57,
    root: 1, appr: .3, line: .35, riff: .55, iv: [.4, .6, .5, .7, .5, 1], dead: .08, glide: .35, rest: .08, vel: .8, one: 1 },
  { id: 'melodic', role: 'BASS', name: 'MOVING LINE', about: 'SINGS UNDER THE SINGER, CHROMATIC STEPS', from: S, refs: ['FUNKBROS'],
    grid: '9..54.5.6..54.549.3.5.546.5.4.55', sw16: .08, lag: 2, human: 4, loop: 2, len: .78, lo: 28, hi: 53,
    root: .8, appr: 1, line: .55, riff: .4, iv: [.4, 1, .7, .6, .3, .4], dead: .06, glide: .04, vel: .72 },
  { id: 'locked', role: 'BASS', name: 'LOCKED DOWN', about: 'FEW NOTES, ALWAYS WITH THE KICK', from: S, refs: ['MGS'],
    grid: '9.....5.7.......9.....5.6...3...', lag: 4, human: 3, loop: 2, len: .62, lo: 28, hi: 48,
    root: 1, appr: .3, line: .2, riff: .9, iv: [.8, .4, .4, .8, .2, .4], dead: 0, glide: 0, vel: .78 },
  { id: 'lowslow', role: 'BASS', name: 'LOW AND SLOW', about: 'LONG NOTES THAT LEAN BACK', from: S, refs: ['DILLA'],
    grid: '9..2...4..5...3.9......3.6....4.', sw16: .5, lag: 12, human: 6, loop: 2, len: 1, lo: 26, hi: 45,
    root: .9, appr: .5, line: .3, riff: .7, iv: [.5, .7, .5, .6, .3, .5], dead: .05, glide: .16, vel: .76 },
  { id: 'offbeat', role: 'BASS', name: 'BETWEEN KICKS', about: 'FILLS THE HOLES OF A STRAIGHT KICK', from: D,
    grid: '.485.485.485.486', lag: 0, human: 1, loop: 1, len: .6, lo: 26, hi: 43,
    root: 1, appr: 0, line: 0, riff: 1, iv: [2.4, .1, .15, .3, .1, .5], dead: 0, glide: 0, vel: .74 },
  { id: 'roller', role: 'BASS', name: 'ROLLER', about: 'LONG SUBS THAT PUSH THE NEXT BAR', from: D,
    grid: '9.....5..4....3.7..4......6..5..', lag: 0, human: 1, loop: 2, len: 1.6, lo: 26, hi: 45,
    root: .9, appr: .3, line: .3, riff: .8, iv: [.5, .5, .7, .7, .3, .4], dead: 0, glide: .4, vel: .8 },
  { id: 'dubspace', role: 'BASS', name: 'DUB SPACE', about: 'A SHORT TUNE, THEN AIR', from: S, refs: ['SLYROBBIE'],
    grid: '3...6.6.8...5...2...4.6.8.......', sw16: .3, lag: 8, human: 4, loop: 2, len: .95, lo: 26, hi: 45,
    root: .8, appr: .3, line: .5, riff: 1, iv: [.7, .7, .7, .8, .1, .3], dead: 0, glide: .05, rest: .1, vel: .84 },
  { id: 'acid', role: 'BASS', name: 'ACID SLIDE', about: 'SIXTEENTHS, OCTAVES, SLIDES', from: D,
    grid: '7575467575756757', lag: 0, human: 0, loop: 1, len: .6, lo: 31, hi: 55,
    root: .7, appr: 0, line: .2, riff: 1, iv: [1.2, .3, .6, .4, .3, 1.2], dead: 0, glide: .34, vel: .7 },
  { id: 'tresillo', role: 'BASS', name: 'EARLY ONE', about: 'PLAYS THE NEXT CHORD BEFORE THE BAR', from: S, refs: ['SON'],
    grid: '3.....9.....8...2.....9.....9...', lag: 0, human: 3, loop: 2, len: .85, lo: 28, hi: 50,
    root: .9, appr: .3, line: .3, riff: .8, iv: [.5, .4, .5, 1, .3, .6], dead: 0, glide: 0, antic: 1, vel: .74 },

  /* ---------- keys and guitar: chords in short or long hits ---------- */
  { id: 'comp', role: 'KEYS', name: 'COMPING', about: 'SHORT CHORDS OFF THE BEAT, MANY RESTS', from: S, refs: ['MILESQ', 'BASIE'],
    grid: '3..5...43..4...4...6...4...4.1.5', sw8: 1, lag: 1, human: 6, loop: 4, len: .5, lo: 50, hi: 74, voice: 'rootless', count: [3, 4], rest: .24, vel: .52 },
  { id: 'blocks', role: 'KEYS', name: 'INNER VOICES', about: 'CLOSE CHORDS THAT RING AND SHIFT', from: S, refs: ['EVANSTRIO'],
    grid: '7......34......37...3..3...4...4', sw8: 1, lag: 4, human: 7, loop: 4, len: 1.6, lo: 48, hi: 74, voice: 'rootless', count: [4, 5], rest: .1, vel: .46 },
  { id: 'clav', role: 'KEYS', name: 'CLICKING 16', about: 'SMALL SHORT CHORDS BETWEEN THE DRUMS', from: S, refs: ['BOOTSY'],
    grid: '2.47..46.4.72.4.2.47.4.6.47..46.', sw16: .12, lag: 0, human: 3, loop: 2, len: .3, lo: 52, hi: 74, voice: 'shell', count: [2, 3], rest: .08, vel: .6 },
  { id: 'soul', role: 'KEYS', name: 'SOUL EIGHTHS', about: 'TRIADS THAT MARK THE BAR', from: D,
    grid: '8...6.5.6...7.4.', sw16: .06, lag: 3, human: 4, loop: 2, len: .75, lo: 52, hi: 76, voice: 'triad', count: [3, 4], rest: .04, vel: .56 },
  { id: 'dust', role: 'KEYS', name: 'WARM LOOP', about: 'NINTH CHORDS AS IF THEY WERE SAMPLED', from: S, refs: ['DILLA'],
    grid: '9......4..5.....8..3......4..2..', sw16: .5, lag: 10, human: 6, loop: 2, len: 1.1, lo: 48, hi: 72, voice: 'ninth', count: [4, 5], rest: .06, vel: .52 },
  { id: 'stab', role: 'KEYS', name: 'CHORD STAB', about: 'ONE SHAPE MOVED AS A BLOCK', from: S, refs: ['UR'],
    grid: '...7..8...7...5...8..7....8...4.', lag: 0, human: 1, loop: 2, len: .4, lo: 50, hi: 74, voice: 'block', count: [3, 4], rest: .12, vel: .58 },
  { id: 'skank', role: 'KEYS', name: 'OFFBEAT CHOP', about: 'CHOPS ON TWO AND FOUR, DRY', from: S, refs: ['SLYROBBIE'],
    grid: '....9.......9...', sw16: .3, lag: 2, human: 3, loop: 1, len: .4, lo: 55, hi: 76, voice: 'triad', count: [3, 3], rest: .03, vel: .54 },
  { id: 'testify', role: 'KEYS', name: 'TESTIFY', about: 'FILLS BEHIND THE VOICE, LIFTS AT THE END', from: S, refs: ['ARETHA'],
    grid: '8..34..56..45..6', sw8: 1, lag: 3, human: 5, loop: 2, len: .85, lo: 48, hi: 79, voice: 'triad', count: [3, 5], rest: .06, vel: .6 },
  { id: 'montuno', role: 'KEYS', name: 'MONTUNO', about: 'AN OFFBEAT FIGURE THAT LOCKS TO THE KEY', from: S, refs: ['SON'],
    grid: '9.9..9.9..9.9.9..9.9..9.9..9.9.9', lag: 0, human: 3, loop: 2, len: .55, lo: 55, hi: 82, voice: 'octave', count: [2, 3], rest: 0, vel: .56 },
  { id: 'fourbar', role: 'GUITAR', name: 'FOUR TO THE BAR', about: 'A SHORT CHORD ON EVERY BEAT', from: S, refs: ['BASIE'],
    grid: '9...9...9...9...', sw8: 1, lag: 0, human: 3, loop: 4, len: .55, lo: 45, hi: 66, voice: 'shell', count: [3, 3], rest: 0, vel: .4, strum: 1 },
  { id: 'scratch', role: 'GUITAR', name: 'SCRATCH 16', about: 'DAMPED STROKES, A FEW THAT RING', from: S, refs: ['BOOTSY'],
    grid: '3.3.7.4..47.3.4.3.3.7.4.24..7.4.', sw16: .12, lag: 0, human: 3, loop: 2, len: .3, lo: 52, hi: 74, voice: 'shell', count: [3, 3], rest: .05, vel: .55, strum: 1, mute: '6667.66676.76676' },
  { id: 'backbeat', role: 'GUITAR', name: 'BACKBEAT CHANK', about: 'ONE HIGH CHORD WITH THE SNARE', from: D,
    grid: '....9.......9...', lag: 5, human: 3, loop: 1, len: .35, lo: 57, hi: 79, voice: 'triad', count: [3, 4], rest: 0, vel: .58, strum: 1 },
  { id: 'tenor', role: 'GUITAR', name: 'SINGLE NOTE LOOP', about: 'A MUTED LINE THAT NEVER MOVES AWAY', from: D,
    grid: '8.6..68..6.8..6.', sw16: .16, lag: 0, human: 3, loop: 1, len: .3, lo: 52, hi: 69, voice: 'single', count: [1, 1], rest: 0, vel: .5, strum: 0 },

  /* ---------- pads and strings ---------- */
  { id: 'wash', role: 'PAD', name: 'WASH', about: 'ONE LONG CHORD PER CHANGE', from: D, lo: 48, hi: 74, voice: 'ninth', count: [3, 4], vel: .4, len: 1, human: 8, every: 0 },
  { id: 'breathe', role: 'PAD', name: 'BREATHING PAD', about: 'SWELLS AND LEAVES A BAR OUT', from: D, lo: 50, hi: 77, voice: 'open', count: [3, 4], vel: .42, len: .8, human: 10, every: 16, rest: .35 },
  { id: 'bows', role: 'STRINGS', name: 'LONG BOWS', about: 'CLOSE PARTS, A NEW BOW PER CHORD', from: D, lo: 52, hi: 79, voice: 'open', count: [3, 4], vel: .46, len: .96, human: 8, every: 16 },
  { id: 'answers', role: 'STRINGS', name: 'STRING REPLIES', about: 'SILENT UNTIL THE LEAD BREATHES', from: D, lo: 60, hi: 84, voice: 'open', count: [2, 3], vel: .5, len: .7, human: 6, every: 16, gaps: 1 },

  /* ---------- textures. hold: bars a cloud stands after a phrase; yields: it goes when they play again; always: under everything ---------- */
  { id: 'afterglow', role: 'TEXTURE', name: 'AFTERGLOW', about: 'MAKES A CHORD OF THE END OF A PHRASE', from: D, lo: 50, hi: 79, voice: 'open', count: [3, 4], vel: .62, len: 1, human: 6, hold: 2, yields: 1 },
  { id: 'halo', role: 'TEXTURE', name: 'HALO', about: 'STANDS BEHIND THEM, NEW WITH EACH CHORD', from: D, lo: 53, hi: 81, voice: 'ninth', count: [2, 4], vel: .5, len: 1, human: 8, hold: 4, always: 1 },
  { id: 'shards', role: 'TEXTURE', name: 'SHARDS', about: 'THROWS PIECES OF IT BACK IN ITS RHYTHM', from: D, lo: 55, hi: 91, count: [1, 1], vel: .6, len: .9, human: 3, hold: 1, shards: 1 },

  /* ---------- arpeggios ---------- */
  { id: 'up16', role: 'ARP', name: 'RISING 16', about: 'CHORD NOTES UPWARD IN SIXTEENTHS', from: D, grid: '9898989898989898', lo: 55, hi: 84, len: .5, order: 'up', human: 1, vel: .42, loop: 1 },
  { id: 'three', role: 'ARP', name: 'THREE ON FOUR', about: 'GROUPS OF THREE AGAINST THE BAR', from: D, grid: '9999999999999999', lo: 55, hi: 81, len: .45, order: 'three', human: 1, vel: .42, loop: 1 },
  { id: 'broken', role: 'ARP', name: 'BROKEN CHORD', about: 'EIGHTHS WITH HOLES, WIDE JUMPS', from: D, grid: '8.6.7.5.8..67.5.', lo: 52, hi: 79, len: .8, order: 'wide', human: 4, vel: .44, loop: 2 },

  /* ---------- lead and winds. plans: four bars each: S say it, R again, Q moved along the scale, H only its
     head, D started later, V with a new end, C closing note, - silence ---------- */
  { id: 'singer', role: 'LEAD', name: 'SINGER', about: 'SMALL STEPS, LONG NOTES, TIME TO BREATHE', from: S, refs: ['ARETHA'],
    grid: '6.3.7.4.5.4.6.3.', lag: 5, human: 6, lo: 60, hi: 82, notes: [3, 5], span: [7, 11], len: .95, steps: [.15, 1, .55, .15, .05], plans: ['S-VC', 'SR-C', 'S-Q-', 'SQ-C'], vel: .68, breath: 4 },
  { id: 'line', role: 'LEAD', name: 'LONG LINES', about: 'RUNNING EIGHTHS THROUGH THE CHANGES', from: S, refs: ['DOWNBEAT', 'SWING'],
    grid: '6..76..77..76..7', sw8: 1, down: 9, lag: 0, human: 6, lo: 58, hi: 84, notes: [6, 10], span: [12, 18], len: .85, steps: [.05, 1, .6, .25, .12], plans: ['SV-C', 'S-QC', 'SQV-', 'SD-C'], vel: .64, breath: 4 },
  { id: 'motif', role: 'LEAD', name: 'ONE IDEA', about: 'TURNS A SHORT MOTIF OVER AND OVER', from: S, refs: ['MILESQ', 'DOWNBEAT'],
    grid: '5..54..64..35..5', sw8: 1, down: 12, lag: 1, human: 7, lo: 58, hi: 82, notes: [3, 5], span: [6, 10], len: .8, steps: [.1, .8, .8, .4, .15], plans: ['S-D-', 'SQ-H', 'S-VC', 'SD-Q', '-S-V'], vel: .62, breath: 5 },
  { id: 'riff', role: 'LEAD', name: 'RIFF', about: 'A SHORT FIGURE THAT STAYS PUT', from: S, refs: ['BOOTSY'],
    grid: '7.45.46.3.47.45.', sw16: .12, lag: 0, human: 3, lo: 60, hi: 79, notes: [3, 5], span: [5, 8], len: .5, steps: [.5, .8, .7, .3, .1], plans: ['SR-R', 'SRHR', 'S-R-', 'SRQR'], vel: .7, breath: 3 },
  { id: 'few', role: 'LEAD', name: 'FEW WORDS', about: 'TWO OR THREE NOTES AND A LONG WAIT', from: D,
    grid: '5..2..5...3.4...', sw16: .5, lag: 12, human: 7, lo: 60, hi: 79, notes: [2, 4], span: [5, 10], len: 1.1, steps: [.2, .7, .8, .4, .1], plans: ['S---', 'S-H-', '-S-C', 'S-D-'], vel: .58, breath: 6 },
  { id: 'signal', role: 'LEAD', name: 'SIGNAL', about: 'THREE NOTES THAT SLIDE AGAINST THE GRID', from: D,
    grid: '6..6..6.4..6..5.', lag: 0, human: 1, lo: 60, hi: 84, notes: [3, 4], span: [6, 9], len: .5, steps: [.5, .3, .6, .7, .3], plans: ['S-D-', 'SD--', 'S---', 'SDQD'], vel: .6, breath: 3 },
  { id: 'section', role: 'WINDS', name: 'SECTION HITS', about: 'SHORT PUNCHES WITH THE DRUMS, THEN AIR', from: S, refs: ['BOOTSY'],
    grid: '7..5..64..5.4.36', sw16: .1, lag: 0, human: 3, lo: 58, hi: 77, notes: [2, 4], span: [4, 7], len: .4, steps: [.9, .6, .5, .2, .05], plans: ['S-R-', '--S-', 'S-RC', '-S-R'], vel: .74, breath: 6 },
  { id: 'reply', role: 'WINDS', name: 'BREATH REPLIES', about: 'WAITS FOR A CALL, ANSWERS PART OF IT', from: S, refs: ['ARETHA', 'MILESQ'],
    grid: '5..4.4.5..4.5..4', lag: 4, human: 5, lo: 58, hi: 80, notes: [3, 5], span: [6, 9], len: .85, steps: [.2, 1, .6, .25, .05], plans: ['----', '---H', '--H-', '----'], vel: .62, breath: 5, waits: 1 },
];

const bank = new Map();
for (const p of list) bank.set(p.id, p);
// learned ones: a built-in profile with what was measured in place of its own values
for (const { base, over, ...p } of LEARNED.profiles) if (bank.has(base)) bank.set(p.id, { ...bank.get(base), ...over, ...p, from: 'MEASURED', like: base });
/** Every built-in profile of a role. */
export const factoryProfiles = (role) => [...bank.values()].filter((p) => p.role === role);
export const factoryProfile = (id) => bank.get(id) ?? null;

/** A grid as numbers 0..1, `16 or 32` long. */
const grids = new Map();
export function grid(text) {
  if (Array.isArray(text)) return text;
  let g = grids.get(text);
  if (!g) {
    g = Float64Array.from(text ?? '................', (c) => (c === '.' || c === ' ' ? 0.012 : 0.03 + (Number(c) / 9) * 0.95));
    grids.set(text, g);
  }
  return g;
}
export const gridText = (values) => Array.from(values, (p) => (p < 0.06 ? '.' : String(Math.max(1, Math.min(9, Math.round((p - 0.03) / 0.95 * 9)))))).join('');
