// Project files: one JSON file with the project and the user samples it uses, so a song can
// leave this browser (backup, another phone) and come back complete. Factory samples are not
// stored: every copy of the app renders them itself. Audio stays lossless as Float32.
//
// { format: 'groovebox-project', version: 1, exported: ISO date,
//   project: { ...as in the app },
//   samples: [{ id, name, root, sr, length, ch: [base64 of Float32 little-endian, one per channel] }] }

export const FILE_FORMAT = 'groovebox-project';
export const FILE_VERSION = 1;

/** Ids of the user samples (U..) that the project's samplers play. */
export function usedUserSamples(project) {
  const ids = new Set();
  for (const inst of Object.values(project.instruments ?? {})) {
    if (['sampler', 'grain'].includes(inst?.type) && typeof inst.sample === 'string' && inst.sample.startsWith('U')) ids.add(inst.sample);
    // SAMPLE pads of drum kits
    if (inst?.type === 'kit') for (const pad of inst.pads ?? []) if (typeof pad?.sample === 'string' && pad.sample.startsWith('U')) ids.add(pad.sample);
  }
  return [...ids].sort();
}

function bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function base64ToBytes(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

export function encodeFloat32(arr) {
  const copy = new Float32Array(arr);
  if (!littleEndian) { const v = new DataView(copy.buffer); for (let i = 0; i < copy.length; i++) v.setFloat32(i * 4, arr[i], true); }
  return bytesToBase64(new Uint8Array(copy.buffer));
}
export function decodeFloat32(b64) {
  const bytes = base64ToBytes(b64);
  if (bytes.length % 4) throw new Error('BROKEN AUDIO DATA');
  if (littleEndian) return new Float32Array(bytes.buffer);
  const v = new DataView(bytes.buffer), out = new Float32Array(bytes.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = v.getFloat32(i * 4, true);
  return out;
}

/** samples: [{ id, name, root, sr, ch: [Float32Array, ...] }] */
export function makeProjectFile(project, samples) {
  return JSON.stringify({
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exported: new Date().toISOString(),
    project,
    samples: samples.map((s) => ({ id: s.id, name: s.name, root: s.root ?? 60, sr: s.sr, length: s.ch[0].length, ch: s.ch.map(encodeFloat32) })),
  });
}

/** Reads a project file. Throws an Error with a short screen message if it is not one. */
export function readProjectFile(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('NOT A GROOVEBOX PROJECT FILE'); }
  if (data?.format !== FILE_FORMAT || !data.project?.song) throw new Error('NOT A GROOVEBOX PROJECT FILE');
  if (data.version > FILE_VERSION) throw new Error('FILE FROM A NEWER VERSION OF THE APP');
  const samples = (data.samples ?? []).map((s) => {
    const ch = (s.ch ?? []).slice(0, 2).map(decodeFloat32);
    if (!ch.length || ch.some((c) => c.length !== s.length) || !(s.sr > 0)) throw new Error(`SAMPLE ${s.id ?? '?'} IS BROKEN`);
    return { id: String(s.id), name: String(s.name ?? s.id).slice(0, 12), root: Number.isFinite(s.root) ? s.root : 60, sr: s.sr, ch };
  });
  return { project: data.project, samples };
}

/** Rewrites sample ids in the project's samplers: map = { oldId: newId }. */
export function remapSamples(project, map) {
  for (const inst of Object.values(project.instruments ?? {})) {
    if (['sampler', 'grain'].includes(inst?.type) && map[inst.sample]) { if (inst.cutsFor === inst.sample) inst.cutsFor = map[inst.sample]; inst.sample = map[inst.sample]; }
    if (inst?.type === 'kit') for (const pad of inst.pads ?? []) if (pad?.sample && map[pad.sample]) pad.sample = map[pad.sample];
  }
  return project;
}

/** A project name (12 characters) that is not taken yet: NAME, NAME-2, NAME-3 ... */
export function freeName(name, taken) {
  const base = (name || 'IMPORT').slice(0, 12);
  if (!taken(base)) return base;
  for (let i = 2; i < 100; i++) {
    const suffix = `-${i}`;
    const n = base.slice(0, 12 - suffix.length) + suffix;
    if (!taken(n)) return n;
  }
  return base;
}

/** File name for a download: letters, digits, dashes. */
export function fileNameFor(project) {
  const slug = (project.name || 'song').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'song';
  return `${slug}.groovebox.json`;
}
