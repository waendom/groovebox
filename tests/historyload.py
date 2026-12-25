#!/usr/bin/env python3
"""A long session with JAM HISTORY and without it, side by side: python3 tests/historyload.py [minutes, 30]

Eight tracks with a band in FREE JAM, LANES on the drums, effects on every track, eight knobs and a macro that move all the time,
notes by hand, mutes, a MARK now and then, and with the history on a performance that is recorded from the first bar to the
last. Two browsers of their own, one with everything on, one with the history off. Prints what the clock of the song took, how
late it was, frames, dropouts as the browser counts them, steps that were left out, and the memory after a clean up.
Not part of check.py: it goes by a real clock."""
import json, sys, threading, time
from playwright.sync_api import sync_playwright
from run import CHROME, serve

MINUTES = float(sys.argv[1]) if len(sys.argv) > 1 else 30

SETUP = """async (on) => {
  const a = window.a = groovebox, { bandSong } = await import('/js/ensemble/setup.js'), { startLanes } = await import('/js/screens/lanes.js'), { defaultMachine } = await import('/js/state/turing.js'), { defaultJam } = await import('/js/ensemble/jam.js');
  await a.loadProject(bandSong('FUNK'));
  const p = a.project;
  a.engine.unlock();
  const kit = Number(Object.keys(p.instruments).find((i) => p.instruments[i].type === 'kit')); p.machines = { [kit]: { ...defaultMachine(kit), mode: 2 } }; startLanes(a, p.machines[kit], kit); p.machines[kit].src = 'LANES';
  p.band.mode = 'FREE JAM'; p.band.jam = { ...defaultJam(), density: 70, complex: 70, surprise: 70 };
  for (let t = 0; t < 8; t++) for (const s of p.fx[t].slots) s.on = true;
  a.engine.applyAllFx();
  // tracks without a player get a phrase of their own
  const ids = Object.keys(p.instruments).map(Number);
  p.song[0].forEach((c, t) => { if (c !== null) return; const n = 100 + t; p.phrases[n] = Array.from({ length: 16 }, (_, i) => ({ n: i % 2 ? null : 48 + (i * 5 + t) % 24, v: i % 2 ? null : 90, i: i % 2 ? null : ids[t % ids.length], fx: [null, null, null] })); p.chains[n] = Array.from({ length: 16 }, (_, i) => ({ p: i ? null : n, t: 0 })); p.song[0][t] = n; });
  p.morphs = Array.from({ length: 8 }, () => []);
  p.morphs[2][0] = { v: 0, t: [{ key: 'fx.0.' + p.fx[2].slots[0].type + '.0', i: null, a: 20, b: 230 }, { key: 'fx.1.' + p.fx[2].slots[1].type + '.1', i: null, a: 20, b: 200 }] };
  a.recorder.set('on', on); a.recorder.set('length', 128);
  if (on) a.recorder.startPerformance();
  const m = window.m = { plan: [], worst: 0, frames: 0, slow: 0, frame: [], moves: 0 };
  const schedule = a.player.schedule.bind(a.player);
  a.player.schedule = () => { const t = performance.now(); schedule(); const d = performance.now() - t; m.worst = Math.max(m.worst, d); m.sum = (m.sum ?? 0) + d; m.n = (m.n ?? 0) + 1; };
  const f = a.recorder.frame.bind(a.recorder);
  a.recorder.frame = (w) => { const t = performance.now(); f(w); const d = performance.now() - t; m.recSum = (m.recSum ?? 0) + d; m.recWorst = Math.max(m.recWorst ?? 0, d); };
  let last = performance.now();
  const tick = () => { const n = performance.now(); m.frames++; if (n - last > 50) m.slow++; last = n; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  let k = 0;
  window.hands = setInterval(() => {
    k++;
    for (let t = 0; t < 8; t++) { const s = p.fx[t].slots[0]; a.engine.setFxValue(t, 0, 0, Math.round(128 + 110 * Math.sin(k / (17 + t)))); }
    a.turnMacro(2, 0, 128 + 120 * Math.sin(k / 23)); a.changed(); m.moves += 9;
    if (k % 200 === 0) { p.tracks[k / 200 % 8].mute = !p.tracks[k / 200 % 8].mute; a.engine.updateTracks(); }
    if (k % 40 === 0) { a.pianoDown(60 + k / 40 % 12); setTimeout(() => a.pianoUp(60 + k / 40 % 12), 150); }
    if (k % 1200 === 0 && on) a.recorder.mark();
  }, 50);
  return a.player.start({ mode: 'song', row: 0 });
}"""
LOOK = """() => ({ min: a.player.stepIndex * 60 / a.project.bpm / 4 / 60, plan: +(m.sum / m.n).toFixed(3), planWorst: +m.worst.toFixed(1), rec: +(m.recSum / m.frames).toFixed(3), recWorst: +(m.recWorst ?? 0).toFixed(1),
  fps: m.frames, slow: m.slow, skipped: a.player.skipped ?? 0, missed: a.player.missedSteps ?? 0, dropouts: a.engine.dropouts(), bars: a.recorder.tape.bars.length, moves: a.recorder.tape.moves.length, texts: a.recorder.tape.texts.last.size, takes: a.recorder.takes.length })"""


def run(on, out, base):
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'])
        ctx = b.new_context(viewport={'width': 412, 'height': 785}, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)[:300]))
        page.goto(base + '/index.html?demo&test#song')
        page.wait_for_selector("html[data-ready='true']")
        cdp = ctx.new_cdp_session(page)
        heap = lambda: (cdp.send('HeapProfiler.collectGarbage'), cdp.send('Runtime.getHeapUsage'))[1]['usedSize'] / 1e6
        ok = page.evaluate(SETUP, on)
        rows, t0 = [], time.time()
        page.wait_for_timeout(5000)
        first = heap()
        while time.time() - t0 < MINUTES * 60:
            page.wait_for_timeout(min(60000, max(1000, (MINUTES * 60 - time.time() + t0) * 1000)))
            rows.append({'t': round((time.time() - t0) / 60, 1), 'heap': round(heap(), 1), **page.evaluate(LOOK)})
            print('HISTORY AN ' if on else 'HISTORY AUS', rows[-1], flush=True)
        end = {}
        if on:
            page.evaluate("() => { clearInterval(hands); }")
            end = page.evaluate("""async () => { const t = performance.now(); const take = a.recorder.stopPerformance(), t1 = performance.now(); a.player.stop();
              const { songOf } = await import('/js/tape/moment.js'), { pack } = await import('/js/tape/store.js'); const t2 = performance.now(); const made = songOf(take.moment, {}); const t3 = performance.now(); const s = pack(take.moment); const t4 = performance.now();
              return { bars: take.bars, stop: t1 - t, song: made.error ?? made.rows.length + ' rows', fits: made.fits, songMs: Math.round(t3 - t2), packMs: Math.round(t4 - t3), packMB: +(s.length / 1e6).toFixed(1) }; }""")
        out[on] = {'ok': ok, 'errors': errors, 'first': round(first, 1), 'rows': rows, 'end': end}
        b.close()


if __name__ == '__main__':
    httpd, base = serve()
    out = {}
    jobs = [threading.Thread(target=run, args=(on, out, base)) for on in (True, False)]
    [j.start() for j in jobs]
    [j.join() for j in jobs]
    httpd.shutdown()
    print(json.dumps(out, indent=1))
