#!/usr/bin/env python3
"""Simulated drums, WANDER and LANES in the real app: the worklet against the same code without it, every model on DRUM
SYNTH with keys and with a finger, an electric kit made acoustic, a patch of lanes with keys alone, taken and undone, and the
example song as an export. Also part of tests/run.py.

    CHROME=/path/to/chrome python3 tests/drums.py [--wav DIR]
"""
import argparse
import base64
import sys

from playwright.sync_api import sync_playwright

WORKLET = """async () => {
  const { KitVoice } = await import('./js/audio/kitvoice.js'), { Kit } = await import('./js/audio/drum/kit.js'), { numbersOf, SET } = await import('./js/audio/drum/packet.js');
  const { kitPreset } = await import('./js/state/presets.js');
  const real = kitPreset('STUDIO').pads.slice(0, 7), electric = (await import('./js/state/bakedkits.js')).bakedKit('808 KIT').pads[5], out = {};
  for (const sr of [44100, 48000]) {
    const c = new OfflineAudioContext(2, sr * 2, sr), e = { ctx: c, samples: null, drumsReady: true, loadCore: async () => true };
    await c.audioWorklet.addModule('./js/audio/drum/processor.js');
    const bus = [c.createGain(), c.createGain()]; bus.forEach((o) => o.connect(c.destination));
    const v = new KitVoice(e, { type: 'kit', pads: [...real, electric], p: { cutoff: 255, reso: 0 } }, bus), chokes = new Map();
    const list = [[0.1, 0, 0.9], [0.1, 5, 0.7], [0.35, 6, 0.7], [0.6, 2, 0.8], [0.6, 5, 0.7], [0.85, 0, 0.6], [1.1, 6, 0.8], [1.3, 7, 0.8]];
    for (const [t, i, x] of list) v.hit(i, t, x, chokes);
    const a = (await c.startRendering()).getChannelData(0);
    const k = new Kit(sr), n = sr * 2, L = new Float32Array(n), R = new Float32Array(n), D = [new Float32Array(n), new Float32Array(n)]; let at = 0, s = 0;
    real.forEach((p, i) => k.message(i, numbersOf(p, 0.8, { sr, what: SET })));
    const go = (to) => { while (at < to) { const z = Math.min(to, (Math.floor(at / 128) + 1) * 128); k.render([[L, R], D], at, z); at = z; } };
    for (const [t, i, x] of list.slice(0, 7)) { go(Math.round(t * sr)); k.message(i, numbersOf(real[i], x, { sr, seed: 1 + (s++ * 7 + i * 131) % 8191 })); }
    go(n);
    let far = 0, loud = 0, late = 0; for (let i = 0; i < sr * 1.29; i++) { far = Math.max(far, Math.abs(a[i] - L[i])); loud = Math.max(loud, Math.abs(a[i])); }
    for (let i = Math.round(sr * 1.7); i < n; i++) late = Math.max(late, Math.abs(a[i] - 0));
    out[sr] = { far, loud, late, open: Math.max(...L.slice(Math.round(sr * 1.7), n).map(Math.abs)) };
  }
  return out;
}"""
SOUND = """async () => {
  const { renderAudio } = await import('./js/audio/render.js'), { movingParts } = await import('./js/ensemble/moving.js'), { migrateProject } = await import('./js/state/migrate.js');
  window.moving = (bars = 8) => { const p = migrateProject(movingParts()); for (const c of Object.values(p.chains)) c.forEach((r, i) => { if (i >= bars) r.p = null; }); return p; };
  window.sound = async (p, o = {}) => { const t = performance.now(), r = await renderAudio(p, { sampleRate: 48000, samples: a.engine.samples, ...o }); if (r.error) return { error: r.error };
    let peak = 0, sum = 0, bad = 0; for (const c of r.channels) for (const x of c) { if (!(Math.abs(x) < 9)) bad++; peak = Math.max(peak, Math.abs(x)); sum += x * x; }
    window.last = r; return { peak, bad, rms: Math.sqrt(sum / 2 / r.channels[0].length), seconds: r.channels[0].length / 48000, ms: performance.now() - t }; };
  window.wavOf = async () => { const { encodeWav } = await import('./js/state/wav.js'); const b = new Uint8Array(encodeWav(last.channels, last.sampleRate, { bits: 16 })); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
}"""


def drum_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'Drums', name, bool(ok), str(detail))
    ctx = browser.new_context(viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True, device_scale_factor=2)
    page = ctx.new_page()
    page.set_default_timeout(60000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(f'{base}/index.html?demo&test#phrase')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    js, wait = page.evaluate, page.wait_for_timeout
    js("() => { window.a = groovebox; window.u = a.ui; }")
    js("async () => { window.PR = await import('./js/state/presets.js'); window.SC = await import('./js/state/schema.js'); }")

    def key(code, n=1):
        for _ in range(n):
            page.keyboard.press(code)
            wait(40)

    def held(mod, code, n=1):
        page.keyboard.down(mod)
        for _ in range(n):
            page.keyboard.press(code)
            wait(30)
        page.keyboard.up(mod)
        wait(30)

    EDIT, OPT, SHIFT = 'KeyX', 'KeyZ', 'ShiftLeft'

    # 1. the worklet plays, sample for sample, what the code without it works out
    r = js(WORKLET)
    check('Worklet und reine Rechnung sind bei 44,1 und 48 kHz Sample für Sample gleich', all(x['far'] < 1e-6 and x['loud'] > .2 for x in r.values()), {k: (x['far'], round(x['loud'], 2)) for k, x in r.items()})
    check('Ein elektrisches HAT in derselben Gruppe schließt das simulierte offene HAT', all(x['late'] < x['open'] * .02 for x in r.values()), {k: (x['late'], x['open']) for k, x in r.items()})

    # 2. DRUM SYNTH: every model, every knob, with keys and in the picture
    out = js("""async () => {
      const { SCREENS } = await import('./js/screens/index.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
      a.player.stop(); a.project.instruments[1] = PR.kitPreset('STUDIO'); u.instId = 1; u.voiceKit = 1; u.pad = 0; a.go('voice');
      const pad = a.project.instruments[1].pads[0], bad = [], names = [];
      for (let k = 0; k < 10; k++) {
        const keys = SC.drumLayout(pad.model).flat(); names.push(SC.DRUM_NAMES[pad.model]);
        for (let i = 0; i < 8; i++) {
          Object.assign(u.voice, { row: 1 + (i >> 2), col: i & 3 }); u.voice.keep = {}; a.dirty();
          for (let t = 0; t < 40; t++) { await wait(25); if (!/LISTENING/.test(document.querySelector('#screen').innerText)) break; }
          const was = pad.p[keys[i]]; SCREENS.voice.input(a, { type: 'edit', dir: was > 200 ? 'down' : 'up' });
          if (pad.p[keys[i]] === was) bad.push(names[k] + ' ' + keys[i] + ' EDIT');
          pad.p[keys[i]] = was;
          // pull each square of the picture to a corner: only knobs of this model move, all inside 0..255
          for (const [x, y] of [[0.02, 0.05], [0.3, 0.9], [0.98, 0.5]]) { const before = { ...pad.p }, h = SCREENS.voice.grab(a, 0.5, 0.5); if (!h) { bad.push(names[k] + ' ' + keys[i] + ' keine Griffe'); continue; } SCREENS.voice.pull(a, h, x, y); u.voice.keep.held = false;
            for (const q of Object.keys(pad.p)) if (pad.p[q] !== before[q] && (!(keys.includes(q) || (keys[i] === 'make' && q === 'pitch')) || !(pad.p[q] >= 0 && pad.p[q] <= 255))) bad.push(names[k] + ' ' + q);
            Object.assign(pad.p, before); }
          Object.assign(u.voice, { row: 1 + (i >> 2), col: i & 3 }); a.dirty(); await wait(30);
          const txt = document.querySelector('#screen').innerText; if (/undefined|NaN/.test(txt)) bad.push(names[k] + ' ' + keys[i] + ' Text');
        }
        Object.assign(u.voice, { row: 0, col: 2 }); SCREENS.voice.input(a, { type: 'edit', dir: 'right' });
      }
      return { bad, names, end: SC.DRUM_NAMES[pad.model] };
    }""")
    check('DRUM SYNTH: zehn simulierte Modelle, jeder Knopf dreht, jeder Griff bleibt im Bild und bei seinen Knöpfen', not out['bad'] and len(set(out['names'])) == 10 and out['end'] == 'SAMPL', out)
    back = js("""async () => { const { SCREENS } = await import('./js/screens/index.js'), pad = a.project.instruments[1].pads[1]; u.pad = 1; Object.assign(u.voice, { row: 0, col: 2 }); pad.p.spot = 99; pad.p.level = 111; const was = JSON.stringify([pad.model, pad.p]);
      SCREENS.voice.input(a, { type: 'edit', dir: 'right' }); const other = pad.model, own = pad.p.spot; SCREENS.voice.input(a, { type: 'edit', dir: 'left' }); return { same: JSON.stringify([pad.model, pad.p]) === was, other, own }; }""")
    check('MODEL weiter und zurück: die eigenen Werte sind noch da', back['same'] and back['own'] != 99, back)

    # 3. an electric kit becomes acoustic with one press, one undo takes it back
    js("async () => { const { bakedKit } = await import('./js/state/bakedkits.js'); a.project.instruments[1] = bakedKit('808 KIT'); a.go('phrase'); u.instId = 1; a.go('inst'); u.inst.row = 2; u.inst.col = 0; a.dirty(); }")
    key('ArrowRight', 2)
    line = js("() => document.querySelector('#screen').innerText.includes('REPLACES OLD ELECTRONIC PADS WITH DRUMS')")
    before = js("() => JSON.stringify(a.project.instruments[1].pads)")
    key(EDIT)
    models = js("() => a.project.instruments[1].pads.map((x) => x.model)")
    names = js("() => a.project.instruments[1].pads.map((x) => x.name)")
    js("() => a.undo()")
    check('ACOUST macht aus einem elektrischen Kit simulierte Trommeln, UNDO bringt es zurück', line and min(models) >= 9 and names[0] == 'KICK' and js("() => JSON.stringify(a.project.instruments[1].pads)") == before, f'{line} {models}')

    # 4. the preset lists: real drums first, the machines on their own tab
    r = js("""async () => { const { SCREENS } = await import('./js/screens/index.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
      for (const cat of ['kit', 'voice']) { u.presets = { cat, tab: 'own', row: 0, top: 0, back: 'inst' }; a.go('presets'); await wait(60); const one = document.querySelector('#screen').innerText.split('\\n').slice(3).join(' '); SCREENS.presets.input(a, { type: 'move', dir: 'right' }); a.dirty(); await wait(60); out[cat] = [one.includes('STUDIO') && !one.includes('808'), /808/.test(document.querySelector('#screen').innerText)]; }
      SCREENS.presets.input(a, { type: 'move', dir: 'left' }); SCREENS.presets.input(a, { type: 'play' }); await wait(300); out.heard = !!a.engine.auditionKit?.real; u.pad = 2; u.presets.row = 11; SCREENS.presets.input(a, { type: 'a' }); out.pad = a.project.instruments[1].pads[2]; a.go('inst'); return out; }""")
    check('Presets: ACOUSTIC und MACHINES getrennt, Anhören und Laden', all(r['kit']) and all(r['voice']) and r['heard'] and r['pad']['model'] >= 9 and len(r['pad']['name']) <= 6, r)

    # 5. LANES with keys alone, from an empty phrase that only names the kit
    js("""() => { const p = a.project; delete p.machines; delete p.band; p.instruments[1] = PR.kitPreset('STUDIO'); a.setTrack(0); a.go('phrase');
      p.phrases[u.phraseId].forEach((st, i) => { Object.assign(st, { n: null, v: null, i: i ? null : 1, fx: [null, null, null] }); delete st.notes; delete st.len; }); u.instId = 1; a.dirty(); }""")
    held(SHIFT, 'ArrowDown')  # TURING
    held(SHIFT, 'ArrowLeft')  # RHYTHM, beside it
    for _ in range(3):
        held(EDIT, 'ArrowRight')
    src = js("() => a.project.machines?.[1]?.src")
    key('ArrowDown')
    key(EDIT)
    where = js("() => u.screen")
    key('ArrowDown', 2)  # the second row of knobs: BURST PUNCH DRIFT WANDER
    key('ArrowRight')
    drift = js("() => a.project.machines[1].lanes[0].drift")
    held(EDIT, 'ArrowUp', 2)
    more = js("() => a.project.machines[1].lanes[0].drift")
    held(OPT, 'ArrowRight')
    key(EDIT)
    off = js("() => [u.band.lanes.lane, a.project.machines[1].lanes[1].on]")
    key(EDIT)
    check('LANES nur mit Tasten: Quelle wählen, öffnen, DRIFT drehen, Spur wechseln, aus und an', src == 'LANES' and where == 'lanes' and more > drift and off == [1, 0] and js("() => a.project.machines[1].lanes[1].on") == 1, f'{src} {where} {drift}→{more} {off}')
    js("() => { a.go('phrase'); a.dirty(); }")
    key('Space')
    js("() => { a.go('lanes'); a.dirty(); }")
    js("async () => { for (let i = 0; i < 100 && a.player.stepIndex < 36; i++) await new Promise((r) => setTimeout(r, 100)); }")
    r = js("() => ({ playing: a.player.playing, run: !!a.player.laneRuns.get(1)?.out, steps: a.player.stepIndex, kit: !!a.engine.voices.get('0:1')?.real?.node, count: a.player.band.windows.map((w) => w.tracks[u.track]?.steps.filter(Boolean).length ?? 0) })")
    check('LANES spielen eine leere Phrase, das Kit klingt im Worklet', r['playing'] and r['run'] and r['kit'] and max(r['count']) > 6, r)
    key(OPT)
    js("() => { u.band.rhythm.row = 4; a.dirty(); }")
    key(EDIT)
    held_ = js("() => a.project.machines[1].held?.filter(Boolean).length ?? 0")
    key(EDIT)
    check('HOLD hält das Muster und lässt es wieder los', held_ >= 4 and js("() => a.project.machines[1].held === undefined"), held_)
    phrases, pid = js("() => [Object.keys(a.project.phrases).length, u.phraseId]")
    js("() => { a.go('btake'); a.dirty(); }")
    wait(150)
    js("async () => { const { SCREENS } = await import('./js/screens/index.js'); const l = [...document.querySelectorAll('[data-tap]')].map((z) => z.getAttribute('aria-label')); u.band.btake.row = l.findIndex((x) => /TAKE/.test(x ?? '')); a.dirty(); }")
    wait(80)
    key(EDIT)
    wait(200)
    took = js("() => Object.values(a.project.phrases).filter((ph) => ph.filter((s) => s.n !== null).length > 5).length")
    n = js("() => Object.keys(a.project.phrases).length")
    js("() => a.player.stop()")
    check('TAKE schreibt auch ohne Band, was die Spuren gespielt haben', n > phrases and took >= 1, f'{phrases}→{n} Phrasen, {took} voll; {js("() => u.msg?.text ?? null")}')
    js("(id) => { a.undo(); u.phraseId = id; }", pid)

    # 6. touch: a lane, the same lane again, a cell above
    js("() => { a.go('lanes'); u.band.lanes = { row: 1, col: 0, lane: 0 }; a.dirty(); }")
    wait(150)

    def tap(sel):
        b = page.locator(sel).first.bounding_box()
        page.touchscreen.tap(b['x'] + b['width'] * .3, b['y'] + b['height'] / 2)
        wait(150)
    tap("[data-lanes='4']")
    one = js("() => [u.band.lanes.lane, a.project.machines?.[1]?.lanes[4].on]")
    tap("[data-lanes='4']")
    two = js("() => a.project.machines[1].lanes[4].on")
    tap("[data-lanes='h1']")
    tap("[data-lanes='h1']")
    three = js("() => a.project.machines[1].lanes[4].from")
    check('LANES mit dem Finger: Spur wählen, aus, Quelle weiter', one[0] == 4 and one[1] != two and three != 'COINS', f'{one} {two} {three}')

    # 7. a burst on the NOTE page
    r = js("""async () => { const { SCREENS } = await import('./js/screens/index.js'); a.go('phrase'); const st = a.project.phrases[u.phraseId][0]; Object.assign(st, { n: 62, v: 100, i: 1 }); u.phrase = { row: 0, col: 0 }; a.goView('step'); Object.assign(u.detail, { area: 'list', row: 0, col: 2 });
      SCREENS.step.input(a, { type: 'edit', dir: 'right' }); SCREENS.step.input(a, { type: 'edit', dir: 'right' }); SCREENS.step.input(a, { type: 'edit', dir: 'up' }); a.dirty(); await new Promise((r) => setTimeout(r, 100)); const t = document.querySelector('#screen').innerText; return { rep: st.rep, up: st.up, shown: t.includes('3x▲') && t.includes('BURST') }; }""")
    check('NOTE: BURST eines Schlags', r == {'rep': 3, 'up': 1, 'shown': True}, r)
    check('Keine Fehler in der Konsole', not errors, errors[:3])
    ctx.close()
    return res


def song_checks(browser, base, add=None, wav=None):
    """The example song MOVING PARTS as sound (no page is looked at)."""
    from run import add as run_add
    res, ctx = [], browser.new_context()
    check = lambda name, ok, detail='': (add or run_add)(res, 'Drums', name, bool(ok), str(detail))
    page = ctx.new_page()
    page.set_default_timeout(60000)
    page.goto(f'{base}/index.html?demo&test')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    js = page.evaluate
    js("() => { window.a = groovebox; }")
    # the example song as sound: the same every time, every track there, and different from bar to bar
    js(SOUND)
    r = js("""async () => { const one = await sound(moving()); let d = 0, n = 0;
      const stems = [];
      for (const t of [0, 1]) { stems.push((await sound(moving(2), { stem: t })).rms); const A = last.channels.map((c) => c.slice()); await sound(moving(2), { stem: t }); n += Math.abs(A[0].length - last.channels[0].length); last.channels.forEach((c, k) => { for (let i = 0; i < Math.min(c.length, A[k].length); i++) d = Math.max(d, Math.abs(c[i] - A[k][i])); }); }
      if (n) d = 1;
      for (let t = 2; t < 6; t++) stems.push((await sound(moving(2), { stem: t })).rms); return { one, d, stems }; }""")
    check('MOVING PARTS: Export ohne Fehler, beide Trommel-Spuren zweimal gleich, jede Spur klingt', not r['one'].get('error') and not r['one']['bad'] and .2 < r['one']['peak'] <= 1 and r['d'] < 1e-3 and min(r['stems']) > 1e-3, f"Spitze {r['one']['peak']:.2f}, Pegel {r['one']['rms']:.3f}, {r['one']['seconds']:.0f} s in {r['one']['ms'] / 1000:.1f} s, Abweichung {r['d']:.1e}, Spuren {[round(x, 3) for x in r['stems']]}")
    if wav:
        for name, call in [('moving-parts', 'sound(moving())'), ('moving-parts-drums', 'sound(moving(), { stem: 0 })'), ('moving-parts-hands', 'sound(moving(), { stem: 1 })')]:
            js(f"async () => {{ await {call}; }}")
            with open(f'{wav}/{name}.wav', 'wb') as f:
                f.write(base64.b64decode(js("() => wavOf()")))
    ctx.close()
    return res


def main():
    from run import CHROME, serve
    ap = argparse.ArgumentParser()
    ap.add_argument('--wav')
    args = ap.parse_args()
    httpd, base = serve()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        res = drum_checks(b, base) + song_checks(b, base, wav=args.wav)
        b.close()
    for r in res:
        print(('OK     ' if r['status'] == 'ok' else 'FEHLER ') + r['name'] + ': ' + str(r['detail'])[:600])
    sys.exit(any(r['status'] != 'ok' for r in res))


if __name__ == '__main__':
    main()
