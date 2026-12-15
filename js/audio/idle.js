// Idle voices go to sleep. The modular SYNTH and MACRYSYN run their oscillators all the time, even
// when nothing is heard. After a note has died away, the voice listens to its own output for a
// moment (an AnalyserNode, 60 ms); if it is silent (under -80 dBFS) it stops all its sources and
// sleeps, and the next note builds it again. A patch that drones without notes is never silent,
// so it stays awake. Offline renders (WAV export, tests) never sleep.

const SILENT = 1e-4;

/** Check after `at` (audio time) whether voice v has gone quiet; if so, let it sleep. */
export function planSleep(v, at) {
  const ctx = v.ctx;
  if (!ctx || typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext) return;
  const token = (v.sleepToken = (v.sleepToken ?? 0) + 1);
  const wait = Math.max(0, at - ctx.currentTime) * 1000 + 300;
  setTimeout(() => {
    if (token !== v.sleepToken || v.asleep || v.gateOn || !v.modVca) return;
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    const out = v.modVca;
    out.connect(an);
    setTimeout(() => {
      try { out.disconnect(an); } catch { /* gone already */ }
      if (token !== v.sleepToken || v.asleep || v.gateOn) return;
      const buf = new Float32Array(an.fftSize);
      an.getFloatTimeDomainData(buf);
      let peak = 0;
      for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
      if (peak < SILENT) { v.dispose(); v.asleep = true; v.e?.onSleep?.(v); }
    }, 60);
  }, wait);
}

/** Before a note: a sleeping voice is built again (its sources start now, ahead of the note). */
export function wake(v) {
  v.sleepToken = (v.sleepToken ?? 0) + 1;
  if (!v.asleep) return;
  v.asleep = false;
  v.build();
  v.sleepToken++; // build() may have planned a check: not now
}
