// SPEECH on the sample list: a line said by the SINGER (js/vox) and kept as a sample. Loaded when somebody asks for it.
// A line that begins with / is sounds instead of spelling (ARPAbet, | between words).
import { emptyProject } from '../state/demo.js';
import { emptyStep } from '../state/phrases.js';
import { SINGER_PARAMS, defaults } from '../state/schema.js';
import { phonesFrom } from '../vox/phones.js';
import { renderAudio } from './render.js';

const SR = 48000, QUIET = 0.0015, letters = (n) => 'abcdefghij'[n / 10 | 0] + 'abcdefghij'[n % 10];
/** → { samples: Float32Array, sr, unknown: words it had to guess }. Throws with a text for the info line. */
export async function speechSample(line, { voice = 4, note = 50 } = {}) {
  const p = emptyProject(); let text = line.trim();
  if (text.startsWith('/')) {
    p.say = {};
    text = text.slice(1).split('|').map((w, i) => { const phones = phonesFrom(w.trim()); if (!phones?.length) throw Error('Not sounds: ' + w.trim()); const name = 'zq' + letters(i); p.say[name] = phones.join(' '); return name; }).join(' ');
  }
  text = text.replace(/\s*\n\s*/g, ', ');
  const inst = p.instruments[1] = { type: 'singer', name: 'SPEECH', text, p: { ...defaults(SINGER_PARAMS), voice, mode: 0 } }, { prepareSinger } = await import('../vox/prepare.js'), words = await prepareSinger(inst, p.say);
  if (!words.syl.length) throw Error('Type an English text');
  // one note says the whole line; a bar of two seconds, as many as it can need
  p.bpm = 120; const bars = Math.min(16, Math.ceil((1 + words.syl.length * 0.42) / 2)); if (words.syl.length > 72) throw Error('Too long for one sample');
  p.chains[0] = Array.from({ length: 16 }, (_, i) => ({ p: i < bars ? (i ? 1 : 0) : null, t: 0 })); p.song[0][0] = 0; for (const k of [0, 1]) p.phrases[k] = Array.from({ length: 16 }, emptyStep); Object.assign(p.phrases[0][0], { n: note, v: 110, i: 1 });
  const r = await renderAudio(p, { sampleRate: SR }); if (r.error) throw Error(r.error);
  const [a, b = a] = r.channels, x = Float32Array.from(a, (v, i) => (v + b[i]) / 2); let from = 0, to = x.length - 1, peak = 0;
  while (from < to && Math.abs(x[from]) < QUIET) from++; while (to > from && Math.abs(x[to]) < QUIET) to--;
  const out = x.slice(Math.max(0, from - 0.01 * SR | 0), Math.min(x.length, to + 0.04 * SR | 0)), n = Math.min(240, out.length >> 1); for (const v of out) peak = Math.max(peak, Math.abs(v)); if (!(peak > 0)) throw Error('Nothing to hear');
  for (let i = 0; i < out.length; i++) out[i] *= 0.8 / peak * Math.min(1, i / n, (out.length - 1 - i) / n);
  return { samples: out, sr: SR, unknown: text === line.trim() ? words.unsure : [] };
}
