// today's vocoder speech for the test phrases
import { speakEnglish } from '../../../js/audio/english.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { PHRASES } from '../phrases.mjs';
mkdirSync('out/base', { recursive: true });
export function wav(x, sr, f) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2); writeFileSync(f, b); }
if (process.argv[1].endsWith('base_speech.mjs')) PHRASES.forEach((t, i) => { try { const r = speakEnglish(t); wav(r.samples, r.sr, `out/base/${String(i).padStart(2, '0')}.wav`); if (r.unknown.length) console.log(i, 'unknown', r.unknown.join()); } catch (e) { console.log(i, t, 'ERROR', e.message); } });
