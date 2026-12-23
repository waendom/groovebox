#!/usr/bin/env python3
"""FIRST CALL and the bands as sound: the same events live, as WAV at 44.1 and 48 kHz and as single tracks,
levels, the two versions A (LISTENING OFF) and B (ON), and what the players cost.

    CHROME=/path/to/chrome python3 tests/bandaudio.py [--wav FOLDER]
"""
import argparse
import base64
import os
import sys
import time

from playwright.sync_api import sync_playwright

SETUP = """async () => {
  const { Band } = await import('./js/ensemble/band.js'); const { renderAudio, heardTracks } = await import('./js/audio/render.js');
  const { firstCall } = await import('./js/ensemble/firstcall.js'); const { bandSong } = await import('./js/ensemble/setup.js');
  const { migrateProject } = await import('./js/state/migrate.js'); const { encodeWav } = await import('./js/state/wav.js');
  const a = window.a = groovebox; window.LOG = [];
  const heard = Band.prototype.heard;
  Band.prototype.heard = function (pl, tr, x) { heard.call(this, pl, tr, x);
    if (x.st && x.fired && !x.fired.skip && x.st.n !== null) LOG.push([pl.stepIndex, tr, x.inst, x.fired.n ?? null, Math.round((x.fired.vel ?? 0) * 1000), x.st.micro ?? 0, x.st.len ?? 0, (x.st.notes ?? []).map((y) => y.n).join('.')].join(' ')); };
  window.song = (id, on = 1) => { const p = migrateProject(id === 'FIRST CALL' ? firstCall({ listening: !!on }) : bandSong(id)); if (id !== 'FIRST CALL') p.band.play = on; return p; };
  window.render = async (id, on, o = {}) => { LOG.length = 0; const p = song(id, on), t = performance.now(); const r = await renderAudio(p, { sampleRate: 48000, samples: a.engine.samples, ...o });
    if (r.error) return { error: r.error };
    let peak = 0, sum = 0, bad = 0; for (const c of r.channels) for (let i = 0; i < c.length; i++) { const x = c[i]; if (!(Math.abs(x) < 9)) bad++; peak = Math.max(peak, Math.abs(x)); sum += x * x; }
    window.last = r; return { ms: performance.now() - t, events: [...LOG], peak, rms: Math.sqrt(sum / r.channels.length / r.channels[0].length), bad, seconds: r.channels[0].length / r.sampleRate, tracks: heardTracks(p) }; };
  window.wav = () => { const b = new Uint8Array(encodeWav(last.channels, last.sampleRate, { bits: 16 })); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
}"""


def main():
    from run import CHROME, serve
    ap = argparse.ArgumentParser()
    ap.add_argument('--wav')
    args = ap.parse_args()
    bad = 0

    def say(ok, text):
        nonlocal bad
        bad += 0 if ok else 1
        print(('OK     ' if ok else 'FEHLER ') + text, flush=True)

    httpd, base = serve()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        page = b.new_page(viewport={'width': 390, 'height': 844})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(240000)
        page.goto(base + '/index.html?demo&test#song')
        page.wait_for_selector("html[data-ready='true']")
        js = page.evaluate
        js(SETUP)
        got = {}
        for name, on in (('A', 0), ('B', 1)):
            r = got[name] = js("([on]) => render('FIRST CALL', on)", [on])
            say(not r['bad'] and .2 < r['peak'] <= 1 and r['rms'] > .02, f"FIRST CALL {name}: {r['seconds']:.1f} s, Spitze {r['peak']:.2f}, Pegel {r['rms']:.3f}, {len(r['events'])} Ereignisse")
            if args.wav:
                os.makedirs(args.wav, exist_ok=True)
                with open(os.path.join(args.wav, f"first-call-{name}-listening-{'on' if on else 'off'}.wav"), 'wb') as f:
                    f.write(base64.b64decode(js('() => wav()')))
        diff = len(set(got['A']['events']) ^ set(got['B']['events']))
        melody = lambda x: [e for e in got[x]['events'] if e.split()[1] == '3']
        kick = lambda x: [e.split()[0] for e in got[x]['events'] if e.split()[1] == '0' and '60' in [e.split()[3], *e.split(' ')[7].split('.')]]
        say(diff > 60 and melody('A') == melody('B') and kick('A') == kick('B'), f"A und B: {diff} verschiedene Ereignisse, die geschriebene Melodie ({len(melody('A'))} Noten) und die Plätze der Kick ({len(kick('A'))}) gleich")
        ratio = got['B']['rms'] / got['A']['rms']
        say(.7 < ratio < 1.4, f'A und B ähnlich laut: {ratio:.2f}')
        r = js("() => render('FIRST CALL', 1, { sampleRate: 44100 })")
        say(r['events'] == got['B']['events'], f"44,1 kHz: dieselben {len(r['events'])} Ereignisse")
        for tr in (1, 2, 4):
            s = js("([t]) => render('FIRST CALL', 1, { stem: t })", [tr])
            say(s['events'] == got['B']['events'] and s['rms'] > .001, f'Track {tr + 1} allein: gleiche Entscheidungen aller Musiker, Pegel {s["rms"]:.3f}')
        # live, in real time: the first eight bars
        js("async () => { LOG.length = 0; await a.openBand(song('FIRST CALL', 1)); a.engine.unlock(); a.player.start({ mode: 'song', row: 0 }); }")
        page.wait_for_function('() => a.player.stepIndex >= 130', timeout=60000)
        live = js('() => { a.player.stop(); return LOG.filter((x) => Number(x.split(" ")[0]) < 128); }')
        same = [e for e in got['B']['events'] if int(e.split()[0]) < 128]
        say(live == same, f'Live gespielt: {len(live)} Ereignisse der ersten 8 Takte gleich dem WAV')

        # what the players cost: the same notes, once decided by the band and once written down as a take
        for id_ in ('JAZZ', 'FUNK', 'SOUL'):
            r = js("([id]) => render(id, 1)", [id_])
            say(not r['bad'] and .1 < r['peak'] <= 1, f"{id_}: {r['seconds']:.1f} s Klang in {r['ms'] / 1000:.1f} s gerechnet, Spitze {r['peak']:.2f}")
        cost = js("""async () => { const { Player } = await import('./js/sequencer/player.js'); const stub = (p) => ({ unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, fxCommand() {}, motionValue() {}, now: 0, stepDur: () => 15 / p.bpm, drum() {},
              voice: (tr, id) => ({ inst: p.instruments[id], instId: id, vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {}, noteOn() {}, noteOff() {} }) });
            const time = (p, bars = 64) => { const e = stub(p), pl = new Player(p, e, { clock: false }); pl.startClock = () => {}; pl.lookahead = .001; pl.start({ mode: 'song', row: 0 }); const t = []; for (let i = 0; i < bars * 16; i++) { const t0 = performance.now(); pl.schedule(); t.push(performance.now() - t0); e.now = pl.next; } t.sort((x, y) => x - y); pl.stop?.(); return { mean: t.reduce((x, y) => x + y, 0) / t.length, p99: t[Math.floor(t.length * .99)], max: t.at(-1) }; };
            const eight = () => { const p = song('SOUL'); let tr = Object.keys(p.band.players).length; const used = new Set(Object.values(p.band.players).map((x) => x.role));
              for (const base of [song('FUNK'), song('TECHNO'), song('AFRO')]) for (const [id, x] of Object.entries(base.band.players)) { if (tr >= 8 || used.has(x.role)) continue; const inst = 0x40 + tr, ph = 0x60 + tr, ch = 0x60 + tr; p.instruments[inst] = base.instruments[id]; p.band.players[inst] = { ...x, uid: 50 + tr }; used.add(x.role); p.band.home[tr] = inst; p.phrases[ph] = structuredClone(Object.values(p.phrases)[0]).map((s) => ({ ...s, n: null })); p.chains[ch] = structuredClone(p.chains[p.song[0][0]]).map((c) => (c.p === null ? c : { ...c, p: ph })); p.song.forEach((r) => { if (r[0] !== null) r[tr] = ch; }); tr++; }
              return p; };
            const four = song('JAZZ'); const drop = Object.keys(four.band.players)[4]; if (drop) delete four.band.players[drop];
            const off = song('SOUL'); off.band.on = 0; const e8 = eight();
            time(song('JAZZ')); time(e8); // warm
            const heap0 = performance.memory?.usedJSHeapSize; const long = song('FUNK'); long.band.mode = 'EVOLVE'; const l = time(long, 1200);
            return { demo: time(structuredClone(a.demoSong ?? off)), off: time(off), four: time(four), eight: time(e8), players: [Object.keys(four.band.players).length, Object.keys(e8.band.players).length], long: l }; }""")
        show = lambda c: f"{c['mean'] * 1000:.0f} µs im Mittel, {c['p99']:.2f} ms bei 99 %, höchstens {c['max']:.2f} ms"
        step = 15 / 112 * 1000
        say(cost['players'] == [4, 8] and cost['eight']['p99'] < step * .1, f"Planen je Step: ohne Band {show(cost['off'])}; 4 Musiker {show(cost['four'])}; 8 Musiker {show(cost['eight'])} (ein Step dauert {step:.0f} ms)")
        say(cost['long']['p99'] < step * .1, f"1200 Takte EVOLVE: {show(cost['long'])}")
        say(not errors, 'keine Fehler ' + '; '.join(errors[:2]))
        b.close()
    httpd.shutdown()
    return 1 if bad else 0


if __name__ == '__main__':
    t0 = time.time()
    code = main()
    print(f'{time.time() - t0:.0f} s')
    sys.exit(code)
