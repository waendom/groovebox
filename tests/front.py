#!/usr/bin/env python3
"""The instrument page as a front panel: every sound of the app with its KNOBS, its list and its ENVELOPE (nothing drawn over
something else or past the page), every control by keys and by finger, and PLAY, which sounds as long as it is held.
Part of tests/check.py (front).
"""
SETUP = """async () => {
  const [P, M, S, I, G, F, E, K] = await Promise.all(['state/presets', 'state/migrate', 'state/spoken', 'screens/instrument', 'ui/grid', 'screens/front', 'screens/envelope', 'state/macros'].map((x) => import(`/js/${x}.js`)));
  window.a = groovebox; window.u = a.ui; window.F = F; window.E = E; window.K = K; window.macrosOf = K.macrosOf; a.player.stop();
  window.all = () => [...['SYNTH', 'FM', 'MACRY', 'ACOUSTIC', 'SAMPLER', 'GRAIN'].flatMap((k) => (P[`${k}_PRESETS`] ?? []).map((f) => f())), ...S.singerPresets.map((f) => f()), { type: 'kit', name: 'KIT', pads: P.kitPreset('STUDIO').pads.slice(0, 16) }];
  window.load = (x) => { for (const k of ['label', 'note', 'group']) delete x[k]; a.project.instruments[0x30] = M.migrateInst(x); u.instId = 0x30; Object.assign(u.inst, { view: null, viewId: 0x30, row: 3, col: 0, fcol: 0, kcol: 0, area: 0, top: 0 }); u.env = { k: 0, col: 0 }; a.engine.instrumentReplaced(0x30); a.go('inst'); return a.project.instruments[0x30]; };
  window.named = (n) => all().find((x) => x.name === n);
  window.key = (type, dir) => a.screenInput({ type, dir });
  // what a page writes: a letter over another letter, or right of the page (29 columns), is a fault
  const put = G.Grid.prototype.put, seen = new Map(); let faults = null;
  G.Grid.prototype.put = function (x, y, text, cls) {
    if (faults && this.ox === 1) [...String(text)].forEach((ch, i) => { if (ch === ' ' || y < 3 || y > 17) return; const at = `${Math.floor(x + i)}:${y}`, was = seen.get(at);
      if (was && was !== ch && !'─═'.includes(was)) faults.push(`${ch} over ${was} at ${at} (${text})`); if (x + i > 29 && x + i < 30.5) faults.push(`${text} leaves the page`); seen.set(at, ch); });
    return put.call(this, x, y, text, cls); };
  window.faultsOf = () => { faults = []; seen.clear(); let g; try { g = I.inst.render(a); } catch (e) { faults.push(String(e.stack).slice(0, 200)); } const f = faults; faults = null; return [f, g]; };
}"""


def front_checks(browser, base, add=None):
    from run import add as run_add
    add = add or run_add
    res = []
    check = lambda name, ok, detail='': add(res, 'Front', name, bool(ok), str(detail))
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append((e.stack or str(e))[:300]))
    page.goto(f'{base}/index.html?demo&test#inst')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    js = page.evaluate
    js(SETUP)
    frame = lambda: js("() => new Promise((r) => { a.dirty(); requestAnimationFrame(() => requestAnimationFrame(r)); })")

    # 1. every sound in every view: whole, and the arrows go from TYPE through all of it and round again
    r = js("""() => { const bad = [], n = {}; for (const x of all()) { const o = load(x); n[o.type] = (n[o.type] ?? 0) + 1;
        const views = o.type === 'singer' ? [0, 1, 2, 3, 4] : ['knobs', 'params', 'env'];
        for (const v of views) { if (o.type === 'singer') u.inst.area = v; else u.inst.view = v; u.inst.row = 0; const rows = [];
          for (let k = 0; k < 60; k++) { const [f] = faultsOf(); if (f.length) { bad.push(`${o.type} ${o.name} ${v} row ${u.inst.row}: ${f[0]}`); break; } rows.push(u.inst.row); key('move', 'down'); if (!u.inst.row) break; }
          if (u.inst.row) bad.push(`${o.type} ${o.name} ${v}: the way down never ends ${rows}`);
          if (o.type !== 'singer' && !rows.includes(2.5)) bad.push(`${o.type} ${v}: no line of views ${rows}`); } }
      return { n, bad }; }""")
    check('Alle Klänge aller Typen in allen Ansichten: nichts übereinander, nichts über den Rand, die Pfeile kommen überall hin und wieder heraus', not r['bad'] and len(r['n']) >= 6, f"{r['n']} {len(r['bad'])} {r['bad'][:4]}")

    # 2. the three engines beside CLASSIC have a front: every control turns its own value with the arrows, and DEL takes it back
    r = js("""() => { const bad = [], kinds = new Set(); let n = 0;
      for (const x of all().filter((x) => ['synth', 'fm', 'macry'].includes(x.type) && !macrosOf(x))) { const o = load(x); const [, g] = faultsOf(); if (!g) continue;
        for (const row of [3, 4]) for (let k = 0; ; k++) { const list = F.frontOf(a, o, () => () => null).rows[row - 3]; if (k >= list.length) break; const c = list[k]; kinds.add(c.kind); n++;
          Object.assign(u.inst, { row, fcol: k }); const was = c.raw(), dir = was >= c.max ? 'left' : 'right'; key('edit', dir); const now = F.frontOf(a, o, () => () => null).rows[row - 3][k]; if (now.raw() === was) bad.push(`${o.name} ${c.label} stays ${was}`);
          now.set(was); if (F.frontOf(a, o, () => () => null).rows[row - 3][k].raw() !== was) bad.push(`${o.name} ${c.label} not back`); } }
      return { n, kinds: [...kinds].sort(), bad }; }""")
    check('MODULAR, FM und MODELS: jeder Knob, Fader, Schalter dreht mit den Pfeilen genau seinen Wert', not r['bad'] and r['n'] > 200 and set(r['kinds']) >= {'big', 'fader', 'knob', 'lamps', 'slide', 'wiring'}, f"{r['n']} {r['kinds']} {r['bad'][:4]}")

    # what the info line says about a control fits behind its name and its longest value
    r = js("""() => { const cut = new Set(); let n = 0; for (const x of all()) { const o = load(x), list = macrosOf(o) ? macrosOf(o).map((d, k) => [d.label, ['+100', K.macroText(o, k)].sort((p, q) => q.length - p.length)[0], d.about])
        : ['synth', 'fm', 'macry'].includes(o.type) ? F.frontOf(a, o, () => () => null).rows.flat().map((c) => [c.label, [0, c.max >> 1, c.max].map((v) => String(c.fmt(v))).sort((p, q) => q.length - p.length)[0], c.about]) : [];
        for (const [l, v, t] of list) { n++; if (F.sayControl(l, v, t)[2][0] !== t) cut.add(`${l} ${v} ${t}`); } } return [n, [...cut]]; }""")
    check('Infozeile der Regler: jeder Text passt ganz hinein', r[0] > 400 and not r[1], r)

    # 3. fingers: a lamp, a switch, the wiring, a fader (it goes with the finger), the picture of the curve, the line of views
    out = {}
    js("() => load(named('SWARM') ?? all().find((x) => x.type === 'macry'))")
    frame()
    page.locator('[aria-label="Model CHORD"]').tap()
    frame()
    out['lamp'] = js("() => /CHORD/.test(document.querySelector('#screen').innerText) && a.project.instruments[0x30].p.model") == 5
    js("() => load(named('REESE'))")
    frame()
    page.locator('[aria-label="WAVE 1 SQR"]').tap()
    out['switch'] = js("() => { const o = a.project.instruments[0x30], w = o.modules.find((m) => m.type === 'osc').p.wave; return F.frontOf(a, o, () => () => null).rows.flat().find((c) => c.label === 'WAVE 1').names[w] === 'SQR'; }")
    page.locator('[aria-label="Envelope, large"]').tap()
    out['curve'] = js("() => u.inst.view") == 'env'
    frame()
    page.locator('[aria-label="KNOBS"]').tap()
    out['line'] = js("() => u.inst.view") == 'knobs'
    js("() => load(all().find((x) => x.type === 'fm' && !macrosOf(x)))")
    frame()
    algo = js("() => a.project.instruments[0x30].p.algo")
    page.locator('[data-front="algo:next"]').tap()
    out['wiring'] = js("() => a.project.instruments[0x30].p.algo") != algo
    frame()
    js("() => { a.project.instruments[0x30].p.l2 = 100; }")
    frame()
    f = page.locator('[aria-label^="LEVEL 2"]').first.bounding_box()
    x, y = f['x'] + f['width'] / 2, f['y'] + f['height'] * .7
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y - f['height'] * .4, steps=6)
    page.mouse.up()
    out['fader'] = 170 < js("() => a.project.instruments[0x30].p.l2") < 250
    check('Mit dem Finger: Modell-Lampe, Wellenschalter, Kurve öffnet ENVELOPE, KNOBS, Verdrahtung, Fader folgt dem Finger', all(out.values()), out)

    # 4. PLAY sounds for as long as it is held, for every kind of sound; EDIT alone is silent; no phrase starts
    js("""async () => { a.engine.unlock(); await a.engine.loadVox(); const e = a.engine, t = e.ctx.createAnalyser(), buf = new Float32Array(2048); t.fftSize = 2048; e.masterG.connect(t);
      window.level = () => { t.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; return Math.sqrt(s / 2048); };
      window.off = 0; window.hits = 0; const P = Object.getPrototypeOf(e); for (const k of ['hearSinger', 'audition', 'preview']) { const f = P[k]; e[k] = function (...x) { hits++; return f.apply(this, x); }; } }""")
    quiet = lambda: page.wait_for_function('() => { window.still = level() < .002 ? (window.still ?? 0) + 1 : 0; return still > 12; }', timeout=20000)
    loud = lambda: page.wait_for_function('() => level() > .004', timeout=10000)
    held = {}
    for name in ['REESE', 'ORGAN', 'SWARM', 'VIOLIN', 'SOUL F']:
        js("(n) => { load(named(n)); if (n === 'SOUL F') a.project.instruments[0x30].text = 'One two three four five six seven eight nine ten.'; window.still = 0; hits = 0; }", name)
        quiet()
        page.keyboard.press('KeyX')
        frame()
        silent = js("() => hits") == 0
        page.keyboard.down('Space')
        loud()
        t = js("() => a.engine.ctx.currentTime")
        page.wait_for_function('(t) => a.engine.ctx.currentTime > t + .9', arg=t)  # (longer than a tap sounds)
        on = js("() => !!a.engine.held && !a.player.playing")
        page.keyboard.up('Space')
        js("() => { window.still = 0; }")
        quiet()
        held[name] = [silent, on, js("() => hits") == 1, js("() => a.engine.held") is None]
    check('PLAY hält jeden Klang, bis die Taste loslässt, startet keine Phrase; EDIT allein bleibt still', all(all(v) for v in held.values()), held)

    # 5. the SINGER held to the end sings its text once, then it is over
    r = {}
    js("""() => { load(named('SOUL F')); a.project.instruments[0x30].text = 'One two three.'; window.still = 0; window.sung = []; const f = a.engine.hearSinger; a.engine.hearSinger = async function (...x) { await f.apply(this, x); const v = this.auditionVoice; sung.push(v.words.syl.length); }; }""")
    quiet()
    page.keyboard.down('Space')
    loud()
    js("() => { window.still = 0; }")
    quiet()
    t = js("() => a.engine.ctx.currentTime")
    page.wait_for_function('(t) => { if (level() > .004) window.again = true; return a.engine.ctx.currentTime > t + 1.5; }', arg=t)
    r = js("() => ({ sung, again: !!window.again, down: !!a.playHeld() })")
    page.keyboard.up('Space')
    check('SINGER: gehalten singt er seinen Text einmal bis zum Ende, ohne Schleife', r == {'sung': [3], 'again': False, 'down': True}, r)
    check('Keine Fehler auf der Seite', not errors, errors[:2])
    ctx.close()
    return res


def main():
    import sys
    from playwright.sync_api import sync_playwright
    from run import CHROME, serve
    httpd, base = serve()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        res = front_checks(b, base)
        b.close()
    httpd.shutdown()
    for r in res:
        print(('OK     ' if r['status'] == 'ok' else 'FEHLER ') + r['name'] + ': ' + str(r['detail'])[:1200])
    sys.exit(any(r['status'] != 'ok' for r in res))


if __name__ == '__main__':
    main()
