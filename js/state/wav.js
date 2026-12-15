// WAV files (RIFF / WAVE): 24 bit PCM for the mix (the limiter keeps it under full scale), or
// 32 bit float for stems, which are taken before the master and may go over 0 dBFS without clipping.

/** channels: Float32Arrays of equal length; float: 32 bit float instead of 24 bit PCM. Returns the bytes. */
export function encodeWav(channels, sampleRate, { float = false } = {}) {
  const ch = channels.length, n = channels[0].length, bytes = float ? 4 : 3;
  const data = n * ch * bytes;
  const head = float ? 58 : 44; // float: fmt chunk with cbSize, and a fact chunk
  const buf = new ArrayBuffer(head + data);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, head - 8 + data, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, float ? 18 : 16, true); v.setUint16(20, float ? 3 : 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * ch * bytes, true);
  v.setUint16(32, ch * bytes, true); v.setUint16(34, bytes * 8, true);
  let o = 36;
  if (float) { v.setUint16(36, 0, true); str(38, 'fact'); v.setUint32(42, 4, true); v.setUint32(46, n, true); o = 50; }
  str(o, 'data'); v.setUint32(o + 4, data, true);
  if (float) {
    const out = new Float32Array(n * ch);
    for (let i = 0, k = 0; i < n; i++) for (let c = 0; c < ch; c++) out[k++] = channels[c][i];
    new Uint8Array(buf, head).set(new Uint8Array(out.buffer)); // little endian on every phone and PC in use
    return buf;
  }
  const out = new Uint8Array(buf, head);
  let w = 0;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const x = Math.max(-1, Math.min(1, channels[c][i]));
      const s = Math.round(x < 0 ? x * 8388608 : x * 8388607);
      out[w++] = s & 255; out[w++] = (s >> 8) & 255; out[w++] = (s >> 16) & 255;
    }
  }
  return buf;
}

/** Reads back what encodeWav wrote (tests): { sampleRate, bits, float, channels: [Float32Array] }. */
export function decodeWav(buf) {
  const v = new DataView(buf);
  const fmt = v.getUint16(20, true), ch = v.getUint16(22, true), sr = v.getUint32(24, true), bits = v.getUint16(34, true);
  let o = 12;
  while (o < buf.byteLength - 8 && String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)) !== 'data') o += 8 + v.getUint32(o + 4, true);
  const size = v.getUint32(o + 4, true), n = size / (ch * (bits / 8));
  o += 8;
  const channels = Array.from({ length: ch }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      if (fmt === 3) { channels[c][i] = v.getFloat32(o, true); o += 4; continue; }
      let s = v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getUint8(o + 2) << 16);
      if (s & 0x800000) s -= 0x1000000;
      channels[c][i] = s / (s < 0 ? 8388608 : 8388607);
      o += 3;
    }
  }
  return { sampleRate: sr, bits, float: fmt === 3, channels };
}
