import { HINTS } from '../state/buffer.js';
// Audio graph:
//   voices -> track (FX in | DRY in) -> slot A -> slot B -> track volume -> master
//   master -> master slot A -> slot B -> compressor -> (+ reverb send) -> output
// The preview voices (piano, auditions) play into the track under the cursor, so you hear
// that track's effects while you play or record.
import { SynthVoice } from './voice.js';
import { SamplerVoice } from './sampler.js';
import { KitVoice } from './kitvoice.js';
import { wandered } from '../state/wander.js';
import { MacryVoice } from './macry.js';
import { FmVoice } from './fmvoice.js';
import { PmVoice } from './pmvoice.js';
import { SingerVoice } from './singer.js';
import { prepareSinger } from '../vox/prepare.js';
import { homeOf } from '../vox/singers.js';
import { isRecorded } from '../state/spoken.js';
import { GrainVoice } from './grainvoice.js';
import { SampleLibrary } from './samples.js';
import { createFx, FX_TRIGGERED } from './fx.js';
import { VOCAL_MODEL, conv } from '../state/schema.js';
import { OWN, slotValues, MASTER_CH, INPUT_CH, CHANNELS, GROUPS, GROUP_CH, BANK_CH, chOf, FX_DEFS } from '../state/fxdefs.js';

/** The slot of the preview voices, behind the sixteen tracks a song can have. */
export const PREVIEW_TRACK = 16;

/** Curve for the safety clipper; its input is the mix halved, so it covers -2..2. */
const CLIP_KNEE = 0.9;
let clipCurve = null;
export function softClip(x) {
  const a = Math.abs(x);
  if (a <= CLIP_KNEE) return x;
  return Math.sign(x) * (CLIP_KNEE + (1 - CLIP_KNEE) * Math.tanh((a - CLIP_KNEE) / (1 - CLIP_KNEE)));
}
function softClipCurve() {
  if (clipCurve) return clipCurve;
  const n = 4097;
  clipCurve = new Float32Array(n);
  for (let i = 0; i < n; i++) clipCurve[i] = softClip(2 * ((i / (n - 1)) * 2 - 1));
  return clipCurve;
}

/** Seconds the skip back memory keeps (the SP-404MKII keeps 25 by default). */
export const SKIP_SECONDS = 20;
const REST_MS = 5 * 60000;

// the voice class of each instrument type (anything else is the modular SYNTH)
const MOUTHS = [4, 2, 1];
const VOICE_OF = { sampler: SamplerVoice, kit: KitVoice, macry: MacryVoice, fm: FmVoice, acoustic: PmVoice, choir: PmVoice, grain: GrainVoice, singer: SingerVoice };
// stop: effects fade with this time constant (-40 dB after about 1.2 s), then start clean
const FX_FADE_TAU = 0.25, FX_FADE_MS = 1400;
// master limiter: peaks stay at or under -1 dBFS; the output comes 3 ms later
export const LIMIT_CEILING = 10 ** (-1 / 20), LIMIT_LOOKAHEAD = 0.003;

export class Engine {
  constructor(project, ctx = null) {
    this.p = project;
    this.ctx = ctx;
    this.voices = new Map();
    this.chokes = Array.from({ length: PREVIEW_TRACK + 1 }, () => new Map());
    this.hits = Array.from({ length: PREVIEW_TRACK + 1 }, () => ({ time: -1, level: 0 }));
    this.samples = new SampleLibrary();
    this.grid = { time: 0, step: 0 };
    this.previewTarget = 0;
    this.worklet = false;
    this.grains = false;      // the granular module (loadGrain)
    this.voxes = false;       // the singer's module (loadVox)
    this.vocals = false;      // the recorded voices of older songs (loadVocal)
    this.ears = new Map();    // track -> the node that keeps its last seconds for GRAIN instruments
    this.onFxChange = () => {};
    this.buffer = 0;          // the level of the open context (HINTS)
    this.wantBuffer = () => this.buffer; // the level the song needs on this device (main.js)
    if (ctx) this.build();
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.buffer = this.wantBuffer();
      this.ctx = new AC({ latencyHint: HINTS[this.buffer] });
      this.build();
      // Never exactly nothing at the output: after 30 s of zeros Chrome puts the device away, and coming back is where the
      // sound can stay broken (soundwatch.js). -160 dB, straight to the device; an export has none of it.
      const hum = this.ctx.createConstantSource();
      hum.offset.value = 1e-8; hum.connect(this.ctx.destination); hum.start();
    }
    return this.ctx;
  }

  /** A song that starts gets the output buffer this device needs for it (state/buffer.js): a new context when that is another one. */
  get bufferDue() { return !!this.ctx?.close && !this.inputOpen && this.wantBuffer() !== this.buffer; }
  fitBuffer() { this.restart(); this.unlock(); }
  /** Dropouts since the context was opened, as the browser counts them, or null. */
  dropouts() { const s = this.ctx?.playbackStats ?? this.ctx?.playoutStats; return s?.underrunEvents ?? s?.fallbackFramesEvents ?? null; }

  /** Must run inside a user gesture (tap or key). */
  unlock() {
    this.usedAt = performance.now();
    // (a tap in the 12 ms in which the sound goes to sleep: a new one at once, or the song would play into a closed gate)
    if (this.ctx && (this.needsRestart || this.sleeping)) this.restart();
    this.ensure();
    if (!this.skipP || this.skipCtx !== this.ctx) this.startSkipBack();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }
    if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
  }

  get running() { return !!this.ctx && this.ctx.state === 'running'; }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  /** Time the listener hears now (output latency taken off), for live recording. */
  get heard() { return this.now - (this.ctx?.outputLatency || this.ctx?.baseLatency || 0); }
  stepDur() { return 60 / this.p.bpm / 4; }

  /* ---------- song grid (kept up to date by the player) ---------- */
  gridSteps(t) { return this.grid.step + (t - this.grid.time) / this.stepDur(); }
  gridPhase(steps, t) { const s = this.gridSteps(t); return (((s % steps) + steps) % steps) / steps; }
  gridTime(steps, after) {
    const s = this.gridSteps(after);
    const next = Math.ceil(s / steps - 1e-6) * steps;
    return this.grid.time + (next - this.grid.step) * this.stepDur();
  }

  build() {
    const ctx = this.ctx;
    this.samples.sampleRate = ctx.sampleRate;
    const g = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; return x; };
    const self = this;
    this.fxEnv = {
      ctx,
      stepDur: () => this.stepDur(),
      phase: (steps, t) => this.gridPhase(steps, t),
      gridTime: (steps, t) => this.gridTime(steps, t),
      get worklet() { return self.worklet; },
      get grains() { return self.grains; },
      running: () => self.transportOn === true,
    };

    // master: insert slots -> compressor -> output, compressor -> reverb -> output
    this.masterIn = g();
    this.comp = ctx.createDynamicsCompressor();
    this.verb = ctx.createConvolver();
    this.verbG = g(0);
    this.masterG = g();
    this.comp.connect(this.masterG);
    this.verb.connect(this.verbG).connect(this.masterG);
    this.verbOn = false;
    // safety clipper: unchanged below 0.9, above it bends softly towards 1.0 instead of the hard
    // clipping at the output; an analyser before it shows when the mix goes over 0 dBFS
    this.clipPre = g(0.5);
    this.clipper = ctx.createWaveShaper();
    this.clipper.curve = softClipCurve();
    // the last gate before the speakers: closed when the page goes to sleep (see sleep())
    this.outGate = g();
    this.masterG.connect(this.clipPre).connect(this.clipper).connect(this.outGate).connect(ctx.destination);
    this.clipAn = ctx.createAnalyser();
    this.clipAn.fftSize = 2048;
    this.clipBuf = new Float32Array(this.clipAn.fftSize);
    this.masterG.connect(this.clipAn);
    this.clicks = new Set();
    this.clickOut = g(1);              // metronome: straight to the output, never resampled
    this.clickOut.connect(ctx.destination);

    const makeSlot = this.makeSlot = () => {
      const s = { in: g(), out: g(), bypass: g(1), wet: g(0), fx: null, type: null, on: false };
      s.in.connect(s.bypass).connect(s.out);
      s.wet.connect(s.out);
      return s;
    };
    this.ch = [];
    const channel = this.makeChannel = (c) => {
      const slots = [makeSlot(), makeSlot()];
      slots[0].out.connect(slots[1].in);
      if (c === MASTER_CH) {
        this.masterIn.connect(slots[0].in);
        slots[1].out.connect(this.comp);
        this.ch.push({ slots });
        return;
      }
      if (c === INPUT_CH) {
        // live input (microphone / line in): its own two effects, then monitored into the master
        const inG = g(), monitor = g(0);
        inG.connect(slots[0].in);
        slots[1].out.connect(monitor).connect(this.masterIn);
        this.ch.push({ slots, inG, monitor, out: slots[1].out });
        return;
      }
      if (c >= GROUP_CH && c < BANK_CH) {
        // a group: its tracks -> its two effects -> its level -> master
        const pre = g(), vol = g();
        pre.connect(slots[0].in);
        slots[1].out.connect(vol).connect(this.masterIn);
        this.ch.push({ slots, pre, vol });
        return;
      }
      // pre: the track with its effects, before its volume (what an ear and FREEZE hear)
      const fxIn = g(), dryIn = g(), pre = g(), vol = g();
      fxIn.connect(slots[0].in);
      slots[1].out.connect(pre);
      dryIn.connect(pre);
      pre.connect(vol).connect(this.masterIn);
      this.ch.push({ slots, fxIn, dryIn, pre, vol, to: this.masterIn });
    };
    for (let c = 0; c < CHANNELS; c++) channel(c);
    this.pv = [g(), g()];
    this.tracks = []; // by track: [through the effects, past them]; route() fills it
    this.tracks[PREVIEW_TRACK] = this.pv;
    this.previewTarget = -1;
    this.route();
    this.setPreviewTarget(0);

    this.updateMaster(true);
    this.updateTracks();
    this.applyAllFx();
    this.limiter = null;
    this.loadCore().then(() => { if (ctx === this.ctx) this.insertLimiter(); });
    this.loadWorklet();

    // an interruption (screen off, call) can leave a resumed context distorted on iOS:
    // remember it and start a fresh context on the next tap
    ctx.onstatechange = () => { if (ctx.state === 'interrupted') this.needsRestart = true; this.onState?.(ctx.state); };
    // the audio device failed: the page would go on as if everything played
    ctx.addEventListener?.('error', () => { if (ctx === this.ctx) { this.needsRestart = true; this.onState?.('error'); } });
  }

  /** True when the mix went over 0 dBFS (before the safety clipper) in the last ~40 ms. */
  clipped() {
    if (!this.clipAn) return false;
    this.clipAn.getFloatTimeDomainData(this.clipBuf);
    for (let i = 0; i < this.clipBuf.length; i++) if (this.clipBuf[i] > 1 || this.clipBuf[i] < -1) return true;
    return false;
  }

  /** The worklet (crusher, recording tap) is loaded only when first needed. */
  /** Skip back: the master's last SKIP_SECONDS always in memory (an AudioWorklet ring buffer). */
  startSkipBack() {
    const ctx = this.ctx;
    this.skipCtx = ctx;
    this.skipP = this.loadCore().then(() => {
      if (!this.worklet || ctx !== this.ctx) return null;
      const node = new AudioWorkletNode(ctx, 'gb-skip', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { seconds: SKIP_SECONDS } });
      const sink = ctx.createGain();
      sink.gain.value = 0;
      this.masterG.connect(node);
      node.connect(sink).connect(ctx.destination);
      this.skipNode = node;
      return node;
    }).catch(() => null);
  }
  /** The skip back memory as { ch: [left, right], sr }, oldest sample first. */
  async dumpSkipBack() {
    if (!this.skipP || this.skipCtx !== this.ctx) this.startSkipBack();
    const node = await this.skipP;
    if (!node) return null;
    return new Promise((resolve) => {
      node.port.onmessage = (e) => resolve({ ch: [e.data.l, e.data.r], sr: e.data.sr });
      node.port.postMessage('dump');
      setTimeout(() => resolve(null), 2000);
    });
  }

  loadCore() {
    if (this.workletP) return this.workletP;
    const ctx = this.ctx;
    this.workletP = (async () => {
      try {
        await ctx.audioWorklet.addModule(new URL('./worklet.js', import.meta.url).href);
        if (ctx === this.ctx) { this.worklet = true; this.rebuildType('crusher'); }
      } catch { /* no worklets: fallbacks are used */ }
      try {
        await ctx.audioWorklet.addModule(new URL('./drum/processor.js', import.meta.url).href);
        if (ctx === this.ctx) this.drumsReady = true;
      } catch { /* the simulated drums stay silent, everything else plays */ }
      return this.worklet;
    })();
    return this.workletP;
  }

  // Only what a song plays is loaded. A first audition can also request it
  // directly without an instrument in the project yet.
  loadWorklet(acoustic = Object.values(this.p.instruments ?? {}).some(i => i?.type === 'acoustic' || i?.type === 'choir')) {
    const main = this.loadMain(acoustic);
    const more = [...(Object.values(this.p.instruments ?? {}).some(isRecorded) ? [this.loadVocal()] : []), ...(this.usesGrains() ? [this.loadGrain()] : []), ...(Object.values(this.p.instruments ?? {}).some((i) => i?.type === 'singer') ? [this.loadVox()] : [])];
    return more.length ? Promise.all([main, ...more]).then(([ready]) => ready) : main;
  }
  /** The choir and the solo voices of older songs: 10 MB of recordings, only for a song that has one. */
  loadVocal() {
    if (this.vocalP) return this.vocalP;
    const ctx = this.ctx;
    this.vocalP = this.loadMain(true).then(async () => {
      if (ctx !== this.ctx || !this.pm) return false;
      try { await ctx.audioWorklet.addModule(new URL('./pm/vocal-module.js', import.meta.url).href); if (ctx === this.ctx) this.vocals = true; } catch { /* that voice stays silent, everything else plays */ }
      return this.vocals;
    });
    return this.vocalP;
  }
  /** The SINGER's module (js/vox/processor.js), loaded when a song has a singer. */
  loadVox() {
    if (this.voxP) return this.voxP;
    const ctx = this.ctx;
    this.voxP = (async () => {
      try { await ctx.audioWorklet.addModule(new URL('../vox/processor.js', import.meta.url).href); if (ctx === this.ctx) this.voxes = true; } catch { /* the singer stays silent, everything else plays */ }
      return this.voxes;
    })();
    return this.voxP;
  }
  /** Granular synthesis is its own module, loaded when a song plays it (js/audio/grain/processor.js). */
  usesGrains() {
    return Object.values(this.p.instruments ?? {}).some((i) => i?.type === 'grain') || (this.p.fx ?? []).some((c) => c?.slots?.some((s) => s?.on && FX_DEFS[s.type]?.cat === 'GRAIN'));
  }
  loadGrain() {
    if (this.grainP) return this.grainP;
    const ctx = this.ctx;
    this.grainP = (async () => {
      try {
        await ctx.audioWorklet.addModule(new URL('./grain/processor.js', import.meta.url).href);
        if (ctx !== this.ctx) return false;
        this.grains = true;
        this.updateEars();
        for (const [type, d] of Object.entries(FX_DEFS)) if (d.cat === 'GRAIN') this.rebuildType(type);
      } catch { /* granular sounds stay silent, their effects let the track through */ }
      return this.grains;
    })();
    return this.grainP;
  }
  /** An ear on every track a GRAIN instrument has as its SOURCE: it must have been listening before the first note. */
  updateEars() {
    if (!this.ctx || !this.grains) return;
    const want = new Set(Object.values(this.p.instruments ?? {}).filter((i) => i?.type === 'grain' && i.p.src).map((i) => i.p.src - 1));
    for (const [tr, x] of this.ears) if (!want.has(tr)) {
      this.ears.delete(tr);
      try { x.from.disconnect(x.node); } catch { /* gone */ }
      x.node.port.postMessage('end'); x.node.disconnect(); x.sink.disconnect();
    }
    for (const tr of want) this.ear(tr);
  }
  ear(tr) {
    if (!this.grains || this.ears.has(tr) || !this.ch?.[chOf(tr)]?.pre) return;
    const node = new AudioWorkletNode(this.ctx, 'gb-ear', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { track: tr } }), sink = this.ctx.createGain(), from = this.ch[chOf(tr)].pre;
    sink.gain.value = 0;
    from.connect(node).connect(sink).connect(this.ctx.destination);
    this.ears.set(tr, { node, sink, from });
  }
  /** A sample for the granular module: { key }, and the sound itself the first time this audio context needs it. */
  grainSound(id) {
    const buf = this.samples?.buffer(this.ctx, id);
    if (!buf) return null;
    const known = this.grainKeys?.ctx === this.ctx ? this.grainKeys : (this.grainKeys = { ctx: this.ctx, map: new WeakMap(), n: 0 });
    let key = known.map.get(buf);
    if (key) return { key };
    known.map.set(buf, key = `${id}#${++known.n}`);
    return { key, sound: { l: buf.getChannelData(0), r: buf.numberOfChannels > 1 ? buf.getChannelData(1) : null, rate: buf.sampleRate } };
  }
  loadMain(acoustic) {
    if (!acoustic) return this.loadCore();
    if (this.pmP) return this.pmP;
    const ctx = this.ctx;
    this.pmP = this.loadCore().then(async ready => {
      if (ctx !== this.ctx) return false;
      try {
        await ctx.audioWorklet.addModule(new URL('./pm/processor.js', import.meta.url).href);
        if (ctx === this.ctx) this.pm = true;
      } catch { /* other instruments remain usable */ }
      return ready;
    });
    return this.pmP;
  }

  /** The master limiter (an AudioWorklet) goes between the master level and the safety clipper. */
  insertLimiter() {
    const ctx = this.ctx;
    if (!ctx || !this.worklet || this.limiter) return;
    try {
      const node = new AudioWorkletNode(ctx, 'gb-limit', {
        numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2],
        processorOptions: { ceiling: LIMIT_CEILING, lookahead: LIMIT_LOOKAHEAD, release: 0.08 },
      });
      this.masterG.disconnect(this.clipPre);
      this.masterG.connect(node).connect(this.clipPre);
      this.limiter = node;
      // every sound passes here: values that are no numbers would silence the whole song for good
      node.port.onmessage = ({ data }) => { if (data === 'broken' && ctx === this.ctx) this.onState?.('broken'); };
      node.onprocessorerror = () => { if (ctx === this.ctx) this.onState?.('broken'); };
    } catch { /* stays with the safety clipper alone */ }
  }

  /** Throw the audio context away; the next tap builds a fresh one with the same project. */
  restart() {
    if (!this.ctx) return;
    for (const v of this.voices.values()) v.dispose();
    this.voices.clear();
    this.auditionVoice = this.auditionKit = null;
    this.sampleSrc = null;
    this.fading = null;
    this.fxFadeToken = (this.fxFadeToken ?? 0) + 1;
    this.clicks.clear();
    for (const c of this.ch) for (const s of c.slots) { try { s.fx?.dispose(); } catch { /* ok */ } }
    this.closeInput?.();
    const old = this.ctx;
    this.ctx = null;
    this.worklet = false;
    this.pm = this.drumsReady = this.grains = this.voxes = this.vocals = false;
    this.workletP = this.pmP = this.grainP = this.voxP = this.vocalP = null;
    this.ears.clear();
    this.needsRestart = this.sleeping = false;
    this.ch = null;
    this.tracks = null;
    this.chokes.forEach((m) => m.clear());
    try { old.onstatechange = null; old.close(); } catch { /* ok */ }
  }

  /**
   * The screen went dark or the app went to the background: silence within 12 ms, then everything
   * stops for good (voices, filters, effects and their tails, the input, the audio context itself).
   * Nothing can glitch while the phone throttles the page; the next tap builds the sound anew.
   */
  sleep() {
    if (!this.ctx || this.sleeping) return;
    this.sleeping = true;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const g = this.outGate?.gain;
    if (g) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.012); }
    setTimeout(() => { if (this.ctx === ctx) this.restart(); }, 40);
  }
  /** Nothing played and nobody touched it for minutes: the audio device is given back, the next tap opens it again. */
  rest(now = performance.now()) { if (this.ctx && !this.inputOpen && now - (this.usedAt ?? now) > REST_MS) this.sleep(); }

  /** After the project object was replaced in place (load, undo). */
  /** After undo or redo: only the instruments that changed lose their voices; effects keep running. */
  restored(changedInsts) {
    for (const id of changedInsts) this.instrumentReplaced(id);
    if (!this.ctx) return;
    this.applyAllFx();
    this.updateMaster();
    this.updateTracks();
  }

  /**
   * What the song's commands need in the voices: modulator slots that an MA command sets (built even
   * at 0%) and a filter on drum kits for CUT and RES. When the need grows, the voices rebuild.
   */
  refreshCmdUse() {
    const mods = new Set();
    let kitFilter = false;
    const scan = (fx) => {
      for (const f of fx ?? []) {
        if (!f) continue;
        if (f.c.startsWith('MA')) mods.add(Number(f.c[2]) - 1);
        else if (f.c === 'CUT' || f.c === 'RES') kitFilter = true;
      }
    };
    for (const ph of Object.values(this.p.phrases ?? {})) for (const st of ph ?? []) scan(st?.fx);
    for (const inst of Object.values(this.p.instruments ?? {})) for (const r of inst?.table?.rows ?? []) scan(r.fx);
    const old = this.cmdUse ?? { mods: new Set(), kitFilter: false };
    const grew = (kitFilter && !old.kitFilter) || [...mods].some((i) => !old.mods.has(i));
    this.cmdUse = { mods: new Set([...old.mods, ...mods]), kitFilter: kitFilter || old.kitFilter };
    if (grew) for (const v of this.voices.values()) { if (v instanceof KitVoice) v.build(); else v.buildMods?.(); }
  }

  reload() {
    for (const v of this.voices.values()) v.dispose();
    this.voices.clear();
    this.cmdUse = null;
    if (!this.ctx) return;
    this.loadWorklet();
    this.fading = null;
    this.fxFadeToken = (this.fxFadeToken ?? 0) + 1;
    for (const c of this.ch) for (const s of c.slots) this.killSlot(s);
    this.applyAllFx();
    this.updateMaster(true);
    this.updateTracks();
  }

  /* ---------- effect slots ---------- */
  killSlot(s) {
    if (s.fx) {
      const old = s.fx;
      try { s.in.disconnect(old.input); old.output.disconnect(); } catch { /* already detached */ }
      setTimeout(() => old.dispose(), 80);
    }
    s.fx = null; s.type = null; s.on = false;
    // A project switch reuses the slots. An old scheduled bypass or fade
    // must not mute the new song or reopen the old wet path.
    const t = this.ctx.currentTime;
    s.bypass.gain.cancelScheduledValues(t);
    s.wet.gain.cancelScheduledValues(t);
    s.bypass.gain.setValueAtTime(1, t);
    s.wet.gain.setValueAtTime(0, t);
  }

  /** C and D of a track join the chain behind B when a macro brings an effect, and leave it when that is gone. */
  addSlots(c, i) {
    const { slots, pre } = this.ch[c];
    while (slots.length <= i) {
      const last = slots.at(-1), s = this.makeSlot();
      s.out.connect(pre);
      last.out.disconnect(pre);
      last.out.connect(s.in);
      slots.push(s);
    }
  }
  trimSlots(c) {
    const { slots, pre } = this.ch[c];
    while (slots.length > OWN && !slots.at(-1).on && !slots.at(-1).fx && !this.p.fx[c]?.slots[slots.length - 1]) {
      const s = slots.pop(), last = slots.at(-1);
      last.out.disconnect(s.in);
      last.out.connect(pre);
      s.out.disconnect();
    }
  }

  /** Bring one slot in line with the project. at: the audio time of a tracker command (E), else now. */
  applySlot(c, i, at = null) {
    if (!this.ctx) return;
    const d = this.p.fx[c]?.slots[i] ?? { on: false };
    if (!this.ch[c].slots[i]) { if (!d.on) return; this.addSlots(c, i); }
    const s = this.ch[c].slots[i];
    const t = Math.max(at ?? 0, this.ctx.currentTime);
    const later = (t - this.ctx.currentTime) * 1000; // ms until then: old effects go only after it
    if (d.on) {
      if (d.type === 'crusher' && !this.worklet) this.loadWorklet();
      if (FX_DEFS[d.type]?.cat === 'GRAIN' && !this.grains) this.loadGrain(); // (it lets the track through until then)
      if (!s.fx || s.type !== d.type) {
        const old = s.fx;
        s.fx = createFx(this.fxEnv, d.type, slotValues(d));
        s.type = d.type;
        s.in.connect(s.fx.input);
        s.fx.output.connect(s.wet);
        if (old) setTimeout(() => old.dispose(), later + 80);
      }
      s.bypass.gain.setTargetAtTime(0, t, 0.006);
      s.wet.gain.setTargetAtTime(1, t, 0.006);
      if (!s.on) s.fx.trigger?.(t);
      s.on = true;
    } else if (s.on || s.fx) {
      s.bypass.gain.setTargetAtTime(1, t, 0.006);
      s.wet.gain.setTargetAtTime(0, t, 0.006);
      const old = s.fx;
      if (old) setTimeout(() => { if (!s.on && s.fx === old) { old.dispose(); s.fx = null; s.type = null; } if (this.ch?.[c]?.slots.includes(s)) this.trimSlots(c); }, later + 120);
      s.on = false;
    }
  }

  applyAllFx() {
    this.route();
    for (let c = 0; c < this.ch.length; c++) for (let i = 0; i < Math.max(this.ch[c].slots.length, this.p.fx[c]?.slots.length ?? 0); i++) this.applySlot(c, i);
  }

  /**
   * The song starts (on) or stops (off). On stop every active effect fades out: its tail (echo,
   * reverb, loop) dies away within about a second, then it is built anew, empty, and opens again,
   * so nothing keeps sounding. The noise effects make by themselves (tape hiss, vinyl crackle)
   * is silent while stopped. The live input's effects are left alone (monitoring goes on).
   */
  fxTransport(on) {
    this.transportOn = on;
    this.fxFadeToken = (this.fxFadeToken ?? 0) + 1;
    if (!this.ctx || !this.ch) return;
    // A quick stop/play must not reopen an old delay line or a scheduled
    // filter sweep. Normal row changes never pass through this reset.
    if (on && this.fading?.length) this.refreshSlots(this.fading);
    const token = this.fxFadeToken;
    const t = this.ctx.currentTime;
    const slots = [];
    this.ch.forEach((c, ci) => c.slots.forEach((s, i) => {
      s.fx?.transport?.(on, t);
      if (!on && ci !== INPUT_CH && s.fx) {
        // Look-ahead can already have put a bypass change after STOP.
        for (const gain of [s.bypass.gain, s.wet.gain]) {
          gain.cancelScheduledValues(t);
          gain.setValueAtTime(gain.value, t);
        }
        s.bypass.gain.setTargetAtTime(s.on ? 0 : 1, t, 0.006);
        if (!s.on) s.wet.gain.setTargetAtTime(0, t, 0.006);
      }
      if (ci !== INPUT_CH && s.on && s.fx) slots.push([ci, i, s]);
    }));
    for (const [, , s] of slots) {
      const g = s.wet.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.setTargetAtTime(on ? 1 : 0, t, on ? 0.006 : FX_FADE_TAU);
    }
    this.fading = on ? null : slots;
    if (on) return;
    setTimeout(() => {
      if (token !== this.fxFadeToken || !this.ctx || !this.ch) return;
      this.refreshSlots(this.fading ?? []); // (not those a sound has woken meanwhile: they would change once more while it plays)
      this.fading = null;
    }, FX_FADE_MS);
  }

  /** After the fade on stop: fresh effects at full level; the old ones' last tails fade out in 40 ms. */
  refreshSlots(slots) {
    const t2 = this.ctx.currentTime;
    for (const [ci, i, s] of slots) {
      const d = this.p.fx[ci]?.slots[i];
      if (!s.on || !s.fx || !d || d.type !== s.type) continue;
      const old = s.fx, tail = this.ctx.createGain();
      try { s.in.disconnect(old.input); } catch { /* already disconnected */ }
      tail.gain.value = s.wet.gain.value;
      tail.gain.setTargetAtTime(0, t2, 0.012);
      s.fx = createFx(this.fxEnv, s.type, slotValues(d));
      s.in.connect(s.fx.input);
      s.fx.output.connect(s.wet);
      try { old.output.disconnect(); old.output.connect(tail).connect(s.out ?? s.wet); } catch { /* ok */ }
      setTimeout(() => { old.dispose(); try { tail.disconnect(); } catch { /* ok */ } }, 120);
      s.wet.gain.cancelScheduledValues(t2);
      s.wet.gain.setTargetAtTime(1, t2, 0.01);
    }
  }

  /**
   * Something is auditioned while the effects still fade after a stop: the channels it plays
   * through (its track and the master) get their fresh effects now, so it is not damped.
   */
  wakeFx() {
    if (!this.fading || !this.ctx) return;
    const now = this.fading.filter(([ci]) => ci === chOf(this.previewTarget) || ci === MASTER_CH);
    if (!now.length) return;
    this.fading = this.fading.filter((x) => !now.includes(x));
    this.refreshSlots(now);
  }

  rebuildType(type) {
    for (let c = 0; c < this.ch.length; c++) for (let i = 0; i < this.ch[c].slots.length; i++) {
      const s = this.ch[c].slots[i];
      if (s.type === type && s.fx) { const old = s.fx; s.fx = null; s.on = false; old.output.disconnect(); setTimeout(() => old.dispose(), 80); this.applySlot(c, i); }
    }
  }

  /** at: the audio time the value belongs to (tracker command, motion step); none = now. */
  setFxValue(c, i, k, v, at = null) {
    const d = this.p.fx[c].slots[i];
    if (!d) return;
    slotValues(d)[k] = v;
    const s = this.ch?.[c]?.slots[i];
    if (s?.fx && s.type === d.type) s.fx.set(k, v, at);
  }

  /** Re-run a one-shot effect (looper, tape stop ...) that is already on. */
  retrigger(c, i, at = null) {
    const s = this.ch?.[c]?.slots[i];
    if (s?.fx && FX_TRIGGERED.includes(s.type)) s.fx.trigger?.(at);
  }

  /**
   * Tracker commands E / X / Y. The sequencer plans a little ahead; the change is scheduled on the
   * audio clock for the step's own time (sample-accurate, also in an offline render), while the
   * project data changes at once, so the next planned step already sees it.
   */
  fxCommand(tr, cmd, a, time) {
    const c = chOf(tr), ch = this.p.fx[c];
    if (cmd === 'FXO') {
      const i = (a >> 4) & 1;
      const v = a & 15;
      const slot = ch.slots[i];
      if (v >= 2 && slot.on) this.retrigger(c, i, time);
      else { slot.on = v !== 0; this.applySlot(c, i, time); }
    } else {
      const i = cmd === 'FXA' ? 0 : 1;
      const def = ch.slots[i];
      const v = Math.min(255, a);
      this.setFxValue(c, i, 0, Math.min(v, this.maxOf(def.type, 0)), time);
    }
    this.onFxChange(c);
  }
  maxOf(type, k) { return FX_DEFS[type]?.ctrl[k].max ?? 255; }

  retime() {
    if (!this.ctx) return;
    for (const c of this.ch) for (const s of c.slots) s.fx?.retime();
    for (const v of this.voices.values()) v.retime();
  }
  resyncFx() { if (this.ctx) for (const c of this.ch) for (const s of c.slots) s.fx?.resync(); }

  /* ---------- master (compressor, reverb, level) ---------- */
  updateMaster(rebuildVerb = false) {
    if (!this.ctx) return;
    const m = this.p.master;
    const c = this.comp;
    c.threshold.value = -4 - (m.comp / 255) * 30;
    c.ratio.value = 1.5 + (m.comp / 255) * 10;
    c.knee.value = 6;
    c.attack.value = 0.005;
    c.release.value = (20 + m.rel * 3) / 1000;
    this.verbG.gain.value = (m.verb / 255) * 0.7;
    // a reverb nobody hears is not worked out (it is the most expensive single part of the master)
    if (this.verbOn !== m.verb > 0) { this.verbOn = m.verb > 0; if (this.verbOn) this.comp.connect(this.verb); else this.comp.disconnect(this.verb); }
    this.masterG.gain.value = conv.level(m.vol) * 0.9;
    if (rebuildVerb || this.verbSize !== m.size) {
      this.verbSize = m.size;
      const len = Math.floor(this.ctx.sampleRate * (0.3 + (m.size / 255) * 4));
      const ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.5;
      }
      this.verb.buffer = ir;
    }
  }

  /* ---------- tracks ---------- */
  /** The channels only some songs have (groups, tracks 9 to 16), and which way every track goes to the master. */
  route() {
    while (this.ch.length < Math.max(CHANNELS, this.p.fx.length)) this.makeChannel(this.ch.length);
    this.p.tracks.forEach((t, i) => {
      const c = this.ch[chOf(i)];
      this.tracks[i] ??= [c.fxIn, c.dryIn];
      const to = t.group !== undefined ? this.ch[GROUP_CH + t.group].pre : this.masterIn;
      if (c.to === to) return;
      c.vol.disconnect(c.to);
      c.vol.connect(c.to = to);
    });
  }
  updateTracks() {
    if (!this.ctx) return;
    this.route();
    this.updateEars();
    const tr = this.p.tracks;
    const solo = tr.some((t) => t.solo);
    const t0 = this.ctx.currentTime;
    for (let t = 0; t < tr.length; t++) {
      const v = tr[t].mute || (solo && !tr[t].solo) ? 0 : conv.level(tr[t].vol);
      this.ch[chOf(t)].vol.gain.setTargetAtTime(v, t0, 0.01);
    }
    (this.p.groups ?? []).forEach((x, g) => this.ch[GROUP_CH + g].vol.gain.setTargetAtTime(x.mute ? 0 : conv.level(x.vol), t0, 0.01));
  }

  /** Preview voices (piano, auditions) sound through this track's effects. */
  setPreviewTarget(t) {
    if (!this.ctx || t === this.previewTarget || t < 0 || !this.ch[chOf(t)]?.fxIn) return;
    this.previewTarget = t;
    this.pv.forEach((x) => x.disconnect());
    this.pv[0].connect(this.ch[chOf(t)].fxIn);
    this.pv[1].connect(this.ch[chOf(t)].dryIn);
  }

  /* ---------- sound sources ---------- */
  /** at: the step it falls on (for WANDER); a pad tapped by hand goes by the clock. */
  drum(track, instId, padIdx, time, vel, locks = null, at = time * 8) {
    const kit = this.p.instruments[instId];
    const pad = kit?.pads?.[padIdx];
    if (!pad || !this.ctx || kit.type !== 'kit') return;
    this.voice(track, instId).hit(padIdx, Math.max(time, this.ctx.currentTime), vel, this.chokes[track], wandered(pad, locks, { seed: this.p.seed ?? 1, inst: instId, i: padIdx, at }));
    this.hit(track, time, vel * Math.min(1, conv.level(pad.p.level)));
  }

  /** How many notes a singer's chord has on this device: a voice of its own for each, and none costs more (`lighten`). */
  get mouths() { return MOUTHS[this.relief ?? 0]; }
  /** Fewer of them, if the song has such chords: true if that helps. Renders always have all of them. */
  lighten() {
    const extra = [...this.voices].filter(([, v]) => v instanceof SingerVoice && v.chordSlot);
    if (this.mouths === 1 || extra.length < 2) return false;
    this.relief = (this.relief ?? 0) + 1;
    for (const [key, v] of extra) if (v.chordSlot >= (v.chordSlot < 4 ? 0 : 4) + this.mouths) { v.dispose(); this.voices.delete(key); }
    return true;
  }

  /** k: 0 is the track's own voice; 1..3 the other notes of a chord (Q command, 4 voices). */
  voice(track, instId, k = 0) {
    if (track === PREVIEW_TRACK && this.fading) this.wakeFx();
    const key = k ? `${track}:${instId}:${k}` : `${track}:${instId}`;
    let v = this.voices.get(key);
    const inst = this.p.instruments[instId];
    if (v && v.inst !== inst) { v.dispose(); this.voices.delete(key); v = null; }
    if (!v) {
      if (!this.cmdUse) this.refreshCmdUse();
      const V = VOICE_OF[inst.type] ?? SynthVoice;
      v = new V(this, inst, this.tracks[track], { track, slot: k });
      v.track = track;
      v.instId = instId;
      v.chordSlot = k;
      this.voices.set(key, v);
    }
    return v;
  }

  hit(track, time, level) {
    this.hits[track] = { time, level };
    const src = track === PREVIEW_TRACK ? this.previewTarget : track;
    if (track === PREVIEW_TRACK && src >= 0) this.hits[src] = { time, level };
    // trigger envelopes (MODS) that listen to this track
    if (src >= 0) for (const v of this.voices.values()) v.modBank?.triggerFrom(src, time, v.track === PREVIEW_TRACK ? this.previewTarget : v.track);
    // sidechain: every slot that listens to this track ducks now
    if (!this.ch) return;
    for (const c of this.ch) for (const s of c.slots) if (s.fx?.duck && s.type === 'sidechain' && s.fx.values[0] === src) s.fx.duck(time, level);
  }

  /** Motion lane value from a phrase step: like turning the knob at that moment. */
  touchAcoustic(c, id, model, k, byte) {
    for (const v of this.voices.values()) {
      if (v.track === c && v.instId === id && v.model === model) v.setKnob?.(k, byte, this.now, true);
    }
  }

  motionValue(tr, key, v, time) {
    const c = chOf(tr), i = key[0] === 'A' ? 0 : 1;
    const k = +key[1];
    if (this.motionHold?.(tr, i, k)) return;
    this.setFxValue(c, i, k, Math.min(v, this.maxOf(this.p.fx[c].slots[i].type, k)), time);
    this.onFxChange(c);
  }

  /* ---------- live input ---------- */
  async openInput() {
    this.ensure();
    if (this.inSrc) return true;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('NO AUDIO INPUT IN THIS BROWSER');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    this.inStream = stream;
    this.inSrc = this.ctx.createMediaStreamSource(stream);
    this.inSrc.connect(this.ch[INPUT_CH].inG);
    this.updateInput();
    return true;
  }
  closeInput() {
    try { this.inSrc?.disconnect(); } catch { /* ok */ }
    this.inStream?.getTracks().forEach((t) => t.stop());
    this.inSrc = null;
    this.inStream = null;
  }
  get inputOpen() { return !!this.inSrc; }
  updateInput() {
    if (!this.ctx) return;
    this.ch[INPUT_CH].monitor.gain.setTargetAtTime(this.inSrc && this.p.input?.monitor ? 1 : 0, this.ctx.currentTime, 0.02);
  }
  /** Analyser for the oscilloscope, listening to a track, 'master' or 'input'. */
  scopeTap(sel) {
    if (!this.ctx || !this.ch) return null;
    if (!this.scopeAn || this.scopeAn.context !== this.ctx) {
      this.scopeAn = this.ctx.createAnalyser();
      this.scopeAn.fftSize = 2048;
      this.scopeAn.smoothingTimeConstant = 0;
      const sink = this.ctx.createGain();
      sink.gain.value = 0;
      this.scopeAn.connect(sink).connect(this.ctx.destination);
      this.scopeSrc = null;
    }
    const src = this.recordSource(sel);
    if (src !== this.scopeSrc) {
      try { this.scopeSrc?.disconnect(this.scopeAn); } catch { /* ok */ }
      src.connect(this.scopeAn);
      this.scopeSrc = src;
    }
    return this.scopeAn;
  }

  /** Node to record from: 'master', a track number, 'input', or a group as 'g0'..'g3' (all after their effects). */
  recordSource(src) {
    if (/^g\d$/.test(src)) return this.ch[GROUP_CH + +src[1]]?.vol ?? this.masterG;
    if (src === 'input') return this.ch[INPUT_CH].out;
    if (typeof src === 'number') return this.ch[chOf(src)]?.vol ?? this.masterG;
    return this.masterG;
  }

  /** Cables, module on/off, filter mode or output route changed: rebuild that instrument's voices. */
  patchChanged(instId) {
    this.updateEars();
    for (const v of this.voices.values()) if (v.instId === instId) v.build();
  }

  paramChanged(instId, modId) {
    if (this.p.instruments[instId]?.type === 'grain') this.updateEars();
    for (const v of this.voices.values()) if (v.instId === instId) v.update(modId);
  }

  /** MODS page edited: new modulator types or destinations rebuild them, the rest updates. */
  modsChanged(instId, structural) {
    for (const v of this.voices.values()) {
      if (v.instId !== instId) continue;
      if (v instanceof KitVoice) { if (structural) v.build(); else v.modBank?.update(); }
      else if (structural) v.buildMods?.(); else v.modBank?.update();
    }
  }

  // Cancelling a gate alone leaves notes, damper changes, pitch ramps
  // and levels that the look-ahead scheduler already placed in the future.
  // Fade the old voice outputs, then let the next play build clean slots.
  stopSequenced() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // The entire count-in was scheduled ahead. Cancel future clicks, and
    // let the current one fade briefly so stopping mid-click stays quiet.
    for (const { o, g, start } of this.clicks ?? []) {
      const gain = g.gain;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(start >= t ? 0 : gain.value, t);
      gain.linearRampToValueAtTime(0, t + 0.004);
      try { o.stop(t + 0.005); } catch { /* already ended */ }
    }
    this.clicks?.clear();
    const retired = [];
    for (const [key, v] of this.voices) {
      if (v.track === PREVIEW_TRACK) { v.noteOff(t); continue; }
      this.voices.delete(key);
      if (v.asleep || v.alive === false) continue;
      v.noteOff(t);
      const level = v.velGainP ?? v.velP;
      level?.rampTo(0, t, .005);
      v.endPass?.(t);
      retired.push(v);
    }
    for (let tr = 0; tr < PREVIEW_TRACK; tr++) this.chokes[tr].clear();
    if (retired.length) setTimeout(() => {
      for (const v of retired) v.dispose();
    }, 30);
  }

  allNotesOff() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.voices.values()) v.noteOff(t);
  }

  /** Voices of a replaced instrument are dropped; new ones are built on the next note. */
  instrumentReplaced(instId) {
    const obj = this.p.instruments[instId];
    if (obj?.type === 'singer') prepareSinger(obj, this.p.say).catch(e => this.onSpeechError?.(e));
    for (const [k, v] of this.voices) if (v.instId === instId) { v.dispose(); this.voices.delete(k); }
  }

  /**
   * The words of a singer to listen to, whatever mode it is in: spoken, or on notes, a syllable each. text: other words.
   * The voice is one of its own, so what plays goes on.
   */
  /** Its text once from beginning to end, never again from the start: sung (a syllable a note, up and down around `note`), in the rhythm
   *  of the song, or spoken, as its MODE says. hold: only for as long as the key is down (letGo). */
  async hearSinger(obj, { text = obj.text, note = homeOf(obj.p.voice), mode = obj.p.mode, hold = false } = {}) {
    this.unlock(); this.wakeFx();
    const sung = mode === 2, inst = { ...obj, text: sung ? text : text.replace(/\n/g, ', '), p: { ...obj.p, mode, flow: obj.p.flow || 1 } }, turn = this.hearTurn = (this.hearTurn ?? 0) + 1, key = {};
    if (hold) this.hold((t) => { key.up = t; }); // (let go before the words are ready: a syllable or two)
    try { await Promise.all([this.loadVox(), prepareSinger(inst, this.p.say)]); } catch (e) { this.onSpeechError?.(e); return; }
    if (turn !== this.hearTurn) return;
    this.auditionVoice?.dispose();
    const v = this.auditionVoice = new SingerVoice(this, inst, this.tracks[PREVIEW_TRACK]), t = this.ctx.currentTime + 0.15, n = sung ? v.words.syl.length : 0, end = (at) => setTimeout(() => { if (this.auditionVoice === v) { v.dispose(); this.auditionVoice = null; } }, 1000 * Math.max(0, at - this.ctx.currentTime));
    if (sung) { for (let i = 0; i < n; i++) v.noteOn(note + [0, 4, 7, 5, 4, 2][i % 6], 0.8, t + i * 0.42, { syl: i }); v.noteOff(t + n * 0.42 + 0.5); v.lineEnd = t + n * 0.42 + 0.5; } else v.noteOn(note, 0.8, t, { line: 0 });
    const last = v.lineEnd, stop = (at) => { if (at < last) { v.noteOff(at); end(at + 1.2); } }; end(last + 1);
    if (key.up !== undefined) stop(t + 0.6); else if (hold) this.hold(stop);
  }
  /** What sounds for as long as a key is held: off(t) ends it. A short tap still lets one hear it. */
  hold(off) { this.letGo(); this.held = { off, from: this.ctx.currentTime }; }
  letGo() { const h = this.held; this.held = null; if (h) { try { h.off(Math.max(this.ctx.currentTime + 0.005, h.from + 0.35)); } catch { /* the sound was started anew meanwhile */ } } }
  /** Another pronunciation in the song: every singer reads its text again. */
  sayChanged() { for (const v of this.voices.values()) if (v instanceof SingerVoice) v.refresh(); }

  /** Listen to a preset without loading it: a synth patch, a sampler, a kit or one drum voice. */
  audition(obj, kind, note = kind === 'sampler' || kind === 'grain' ? 60 : 45, hold = false) {
    if (kind === 'singer') { this.hearSinger(obj, { hold }); return; }
    this.unlock();
    this.wakeFx();
    const t = this.ctx.currentTime + 0.02;
    const out = this.tracks[PREVIEW_TRACK];
    if (kind === 'voice' || kind === 'kit') {
      // a kit of its own to listen on; one sound after the other rings out on four places
      const k = this.auditionKit?.ctx === this.ctx ? this.auditionKit : (this.auditionKit = new KitVoice(this, { type: 'kit', name: '', tag: '', pads: [], p: { cutoff: 255, reso: 0 } }, out));
      const say = (i, pad, at) => { k.inst.pads[i] = pad; k.hit(i, at, 0.9, this.chokes[PREVIEW_TRACK]); };
      if (kind === 'voice') { k.inst.tag = ''; this.auditionAt = ((this.auditionAt ?? 0) + 1) % 4; say(12 + this.auditionAt, obj, t); return; }
      k.inst.tag = obj.tag;
      [0, 5, 2, 5, 0, 0, 2, 6].forEach((pi, i) => { if (obj.pads[pi]) say(pi, obj.pads[pi], t + i * this.stepDur() * 2); });
      return;
    }
    this.auditionVoice?.dispose();
    const v = new (VOICE_OF[kind] ?? SynthVoice)(this, obj, out);
    this.auditionVoice = v;
    const end = () => setTimeout(() => { if (this.auditionVoice === v) { v.dispose(); this.auditionVoice = null; } }, 4000); let down = hold;
    if (hold) this.hold((at) => { down = false; v.noteOff(at); end(); }); else end();
    const play = () => {
      const t1 = this.ctx.currentTime + 0.02;
      v.noteOn(note, 0.9, t1, { glide: 0 }); if (down) return;
      const sung = (kind === 'acoustic' || kind === 'choir') && obj.p.model === VOCAL_MODEL;
      v.noteOff(t1 + (kind === 'sampler' || kind === 'grain' || sung ? 1.6 : 0.7));
    };
    if ((kind === 'sampler' || (kind === 'grain' && !obj.p.src)) && !this.samples.ready(obj.sample)) this.samples.ensure(obj.sample).then(play); else play();
  }

  /** Play a whole sample from the library once. */
  /** note: a piano key; the sample plays at that pitch against its root note. */
  auditionSample(id, note = null, from = 0, to = 1) {
    this.unlock();
    const go = () => {
      const buf = this.samples.buffer(this.ctx, id);
      if (!buf) return;
      this.sampleSrc?.stop();
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      if (note !== null) s.playbackRate.value = 2 ** ((note - (this.samples.info(id)?.root ?? 60)) / 12);
      s.connect(this.pv[1]);
      // from/to: a part of the sample (the trim of the skip back page), as 0..1 of its length
      s.start(this.ctx.currentTime + 0.01, from * buf.duration, Math.min((to - from) * buf.duration, 8));
      this.sampleSrc = s;
    };
    if (this.samples.ready(id)) go(); else this.samples.ensure(id).then(go);
  }
  /** Listen to sound that is not in the library yet (the result of SAMPLE EDIT), at most 8 s. */
  auditionChannels(ch, sr, note = null, root = 60) {
    this.unlock();
    if (!this.ctx || !ch?.[0]?.length) return;
    const buf = this.ctx.createBuffer(ch.length, ch[0].length, sr);
    ch.forEach((d, i) => buf.copyToChannel(d, i));
    this.sampleSrc?.stop();
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    if (note !== null) s.playbackRate.value = 2 ** ((note - root) / 12);
    s.connect(this.pv[1]);
    s.start(this.ctx.currentTime + 0.01, 0, Math.min(buf.duration, 8));
    this.sampleSrc = s;
  }
  stopAudition() { try { this.sampleSrc?.stop(); } catch { /* ok */ } this.sampleSrc = null; }

  /** Short audition from the UI (inserting notes, tapping pads, editing a voice). */
  /** slot: a voice of its own per note, to hear a chord. */
  preview(instId, note, vel = 0.9, track = PREVIEW_TRACK, slot = 0, hold = false) {
    this.unlock();
    const inst = this.p.instruments[instId];
    if (!inst) return;
    const t = this.ctx.currentTime + 0.005;
    if (inst.type === 'kit') {
      const pad = note - 60;
      if (pad >= 0 && pad < 16) this.drum(track, instId, pad, t, vel);
      return;
    }
    const v = this.voice(track, instId, slot);
    v.noteOn(note, vel, t, { glide: 0 });
    if (hold) this.hold((at) => v.noteOff(at)); else v.noteOff(t + (inst.type === 'singer' ? v.long ?? 1.2 : (inst.type === 'acoustic' || inst.type === 'choir') && inst.p.model === VOCAL_MODEL ? 1.2 : 0.32));
    this.hit(track, t, vel);
  }

  /* ---------- metronome ---------- */
  click(t, accent) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = accent ? 1760 : 1320;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(accent ? 0.22 : 0.14, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g).connect(this.clickOut);
    const clicks = this.clicks, entry = { o, g, start: t };
    clicks.add(entry);
    o.onended = () => { clicks.delete(entry); o.disconnect(); g.disconnect(); };
    o.start(t); o.stop(t + 0.05);
  }

  /* ---------- resampling: record the master, one track or the input (after their effects) ---------- */
  /**
   * Record from src until stop() (or maxSec): for the sampler's microphone recording.
   * Returns { done: Promise<{ ch, sr }>, stop(), level() (peak since the last call), seconds() }.
   */
  startRecording(src, maxSec = 30) {
    const ctx = this.ensure();
    const sr = ctx.sampleRate, total = Math.round(maxSec * sr);
    const L = new Float32Array(total), R = new Float32Array(total);
    let n = 0, peak = 0, stopped = false, node = null, resolve;
    const done = new Promise((r) => { resolve = r; });
    const sink = ctx.createGain();
    sink.gain.value = 0;
    sink.connect(ctx.destination);
    const stop = () => {
      if (stopped) return;
      stopped = true;
      try { src.disconnect(node); node.disconnect(); sink.disconnect(); } catch { /* ok */ }
      resolve({ ch: [L.slice(0, n), R.slice(0, n)], sr });
    };
    const take = (l, r) => {
      if (stopped) return;
      for (let i = 0; i < l.length && n < total; i++, n++) { L[n] = l[i]; R[n] = r[i]; const a = Math.abs(l[i]); if (a > peak) peak = a; }
      if (n >= total) stop();
    };
    if (this.worklet) {
      node = new AudioWorkletNode(ctx, 'gb-tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      node.port.onmessage = (e) => take(e.data.l, e.data.r);
    } else {
      node = ctx.createScriptProcessor(4096, 2, 1);
      node.onaudioprocess = (e) => { const b = e.inputBuffer; take(b.getChannelData(0), b.getChannelData(1)); };
    }
    src.connect(node);
    node.connect(sink);
    return { done, stop, level: () => { const p = peak; peak = 0; return p; }, seconds: () => n / sr, max: maxSec };
  }

  record(t0, dur, src = this.masterG) {
    const ctx = this.ensure();
    const sr = ctx.sampleRate;
    const total = Math.round(dur * sr);
    const L = new Float32Array(total), R = new Float32Array(total);
    let filled = 0;
    const take = (t, l, r) => {
      const off = Math.round((t - t0) * sr);
      for (let i = 0; i < l.length; i++) {
        const k = off + i;
        if (k >= 0 && k < total) { L[k] = l[i]; R[k] = r[i]; if (k + 1 > filled) filled = k + 1; }
      }
    };
    return new Promise((resolve) => {
      let node, sink = ctx.createGain();
      sink.gain.value = 0;
      sink.connect(ctx.destination);
      const finish = () => {
        try { src.disconnect(node); node.disconnect(); sink.disconnect(); } catch { /* ok */ }
        resolve({ ch: [L.subarray(0, Math.max(1, filled)), R.subarray(0, Math.max(1, filled))], sr });
      };
      if (this.worklet) {
        node = new AudioWorkletNode(ctx, 'gb-tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
        node.port.onmessage = (e) => take(e.data.t, e.data.l, e.data.r);
      } else {
        node = ctx.createScriptProcessor(4096, 2, 1);
        node.onaudioprocess = (e) => { const b = e.inputBuffer; take(e.playbackTime, b.getChannelData(0), b.getChannelData(1)); };
      }
      src.connect(node);
      node.connect(sink);
      setTimeout(finish, Math.max(0, (t0 + dur - ctx.currentTime) * 1000) + 350);
    });
  }
}
