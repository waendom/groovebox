#!/usr/bin/env python3
"""The browser checks of the groovebox (Playwright + Chrome), one function per part. check.py runs them (and the other
test files) side by side, and only those a change can have touched:

  python3 tests/run.py                    what the change since origin/main touches, exit code 1 on any failure
  python3 tests/run.py --all              everything
  python3 tests/run.py --list             what would run, and why

The app is opened with ?demo&test, so it neither loads nor overwrites saved projects.
"""
import functools, http.server, json, os, re, socketserver, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
VIEWPORTS = [(320, 568), (360, 740), (375, 667), (390, 844), (412, 915), (430, 932)]
KNOWN_NARROW = None  # since phase 1 the screen zooms down below 350 px


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=ROOT)
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', 0), handler)
    httpd.daemon_threads = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f'http://127.0.0.1:{httpd.server_address[1]}'


def add(results, group, name, ok, detail, status=None):
    results.append({'group': group, 'name': name, 'status': status or ('ok' if ok else 'fail'), 'detail': detail})


def suite(browser, base, names, at_once=4):
    """Steps of the offline suite (tests/suite.js), a few per page (all in one page keep over 6 GB of audio memory)."""
    res, fp = [], {}
    for part in [names[i:i + at_once] for i in range(0, len(names), at_once)]:
        r, f = suite_page(browser, f"{base}/tests/index.html?only={','.join(part)}",
                          "async () => { const m = await import('./suite.js'); await m.runOffline(); return [m.results, m.fingerprints]; }")
        res += r
        fp.update(f)
    return res, fp


def device(browser, base, stress=False):
    """The device checks and the scheduler of the test page; the stress test only when asked: it measures the machine."""
    return suite_page(browser, f"{base}/tests/index.html?auto&only=-{'' if stress else '&nostress'}", None)[0]


def suite_page(browser, url, run):
    ctx = browser.new_context()
    page = ctx.new_page()
    page.set_default_timeout(240000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    if run:
        r, f = page.evaluate(run)
    else:
        page.wait_for_selector("html[data-done='true']")
        r, f = page.evaluate('[window.__results, window.__fingerprints]')
    ctx.close()
    return r + [{'group': 'Testlauf', 'name': 'Fehler auf der Testseite', 'status': 'fail', 'detail': e} for e in errors], f


def phone(browser, base):
    """The app on a phone, with a demo song, and real touch: (ctx, page, errors, cdp, centre, press, chord, st)."""
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=3)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(f'{base}/index.html?demo&test#song')
    page.wait_for_selector("html[data-ready='true']", timeout=15000)
    cdp = ctx.new_cdp_session(page)
    def centre(sel):
        b = page.locator(sel).first.bounding_box()
        return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    def press(sel):
        x, y = centre(sel); page.touchscreen.tap(x, y); time.sleep(0.15)
    def chord(sel1, sel2):
        (x1, y1), (x2, y2) = centre(sel1), centre(sel2)
        tp = lambda pts: [{'x': x, 'y': y, 'id': i} for i, (x, y) in pts]
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': tp([(0, (x1, y1))])}); time.sleep(0.08)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': tp([(0, (x1, y1)), (1, (x2, y2))])}); time.sleep(0.08)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': tp([(0, (x1, y1))])}); time.sleep(0.05)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); time.sleep(0.15)
    st = lambda: page.evaluate("() => ({ screen: groovebox.ui.screen, playing: groovebox.player.playing, row: groovebox.ui.song.row, base: groovebox.ui.kbdBase, rec: !!groovebox.ui.rec, cell: groovebox.project.song[groovebox.ui.song.row][groovebox.ui.song.col] })")
    return ctx, page, errors, cdp, centre, press, chord, st


def quiet_console(res, part, errors):
    add(res, 'App', f'Konsole ohne Fehler ({part})', not errors, '; '.join(errors[:5]) if errors else 'keine Fehlermeldungen')


def app_checks(browser, base):
    """The app on a phone, first part: every page, the deck, the map, PERFORM, recording, the sounds' pages."""
    res = []
    ctx, page, errors, cdp, centre, press, chord, st = phone(browser, base)

    # every screen, with and without the menu, renders 21 lines without an error
    ids = page.evaluate("async () => Object.keys((await import('/js/screens/index.js')).SCREENS)")
    bad = []
    for sid in ids:
        for menu in (False, True):
            before = len(errors)
            n = page.evaluate("""([sid, menu]) => { const a = window.groovebox;
              if (sid === 'presets') a.ui.presets = { cat: 'synth', shelf: 0, side: 1, row: 0, top: 0, back: 'inst' };
              if (sid === 'fxlist') a.ui.fxlist = { slot: 0, row: 0, top: 0, back: 'fx' };
              if (sid === 'cables' || sid === 'module') a.ui.instId = 2;
              a.go(sid); a.ui.menu.open = menu; a.dirty();
              return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(document.querySelectorAll('#screen .ln').length)))); }""", [sid, menu])
            if n != 21 or len(errors) > before:
                bad.append(f"{sid}{' +MENU' if menu else ''}: {n} Zeilen {errors[before:][:1]}")
    page.evaluate("() => { groovebox.ui.menu.open = false; groovebox.go('song'); groovebox.dirty(); }")
    add(res, 'App', f'Alle {len(ids)} Ansichten mit und ohne Menü', not bad, '; '.join(bad) if bad else 'je 21 Zeilen, keine Fehler')

    # the deck with real touch events
    page.evaluate("() => { groovebox.ui.song.row = 0; groovebox.ui.song.col = 0; groovebox.dirty(); }")
    steps = []
    s0 = st(); press('[data-key=down]'); s = st(); steps.append(('↓', s['row'] == s0['row'] + 1))
    page.evaluate("() => { const a = groovebox, p = a.project; for (let c = 0; c < 8; c++) { const r = p.song.findIndex((x) => x[c] !== null); if (r >= 0) { a.ui.song.row = r; a.ui.song.col = c; a.ui.track = c; break; } } a.dirty(); }")  # CHAIN opens only from a cell that holds one
    chord('[data-key=select]', '[data-key=right]'); steps.append(('SEL+→ öffnet CHAIN', st()['screen'] == 'chain'))
    chord('[data-key=select]', '[data-key=left]'); steps.append(('SEL+← zurück zu SONG', st()['screen'] == 'song'))
    page.evaluate("() => { groovebox.ui.song.row = 1; groovebox.dirty(); }"); press('[data-key=up]'); steps.append(('↑', st()['row'] == 0))
    page.evaluate("() => { groovebox.ui.song.row = 4; groovebox.ui.song.col = 0; groovebox.project.song[4][0] = null; groovebox.dirty(); }")
    press('[data-key=a]'); steps.append(('EDIT setzt Chain', st()['cell'] is not None))
    chord('[data-key=b]', '[data-key=a]'); steps.append(('OPT+EDIT löscht', st()['cell'] is None))
    press('[data-key=start]'); steps.append(('START spielt', st()['playing']))
    press('[data-key=start]'); steps.append(('START stoppt', not st()['playing']))
    b0 = st()['base']; press('[data-oct=up]'); steps.append(('Oktave +', st()['base'] > b0))
    b1 = st()['base']; press('[data-oct=down]'); steps.append(('Oktave -', st()['base'] < b1))
    r0 = st()['rec']; press('[data-rec]'); steps.append(('REC schaltet', st()['rec'] != r0)); press('[data-rec]')
    failed = [n for n, ok in steps if not ok]
    add(res, 'App', f'Bedienfeld per Touch ({len(steps)} Aktionen)', not failed, ('fehlgeschlagen: ' + ', '.join(failed)) if failed else 'alle Aktionen wirken')

    # chord bridge: a tap deletes, held with arrows it deletes along the way, one undo restores all
    def hold_bridge_with(arrows):
        # pointer events sent directly: finger 1 holds the bridge, finger 2 taps the arrow
        page.evaluate("""(n) => { const deck = document.querySelector('#deck');
          const fire = (sel, type, id) => (sel ? deck.querySelector(sel) : deck).dispatchEvent(new PointerEvent(type, { pointerId: id, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: id === 11 }));
          fire('[data-chord] rect.k-fill', 'pointerdown', 11);
          for (let i = 0; i < n; i++) { fire('[data-key=down] rect.k-fill', 'pointerdown', 12 + i); fire(null, 'pointerup', 12 + i); }
          fire(null, 'pointerup', 11); }""", arrows)
        time.sleep(0.15)
    page.evaluate("() => { const a = groovebox; a.go('song'); a.ui.song.col = 1; a.ui.song.row = 10; for (let r = 10; r < 14; r++) a.project.song[r][1] = r; a.dirty(); }")
    cells = lambda: page.evaluate("() => [10, 11, 12, 13].map(r => groovebox.project.song[r][1])")
    bsteps = []
    press('[data-chord]'); bsteps.append(('Tipp auf die Brücke löscht', cells() == [None, 11, 12, 13]))
    hold_bridge_with(2); bsteps.append(('Halten + 2× ↓ löscht 2 weitere', cells() == [None, None, None, 13]))
    page.evaluate("() => groovebox.undo()"); bsteps.append(('ein Undo stellt den Wisch wieder her', cells() == [None, 11, 12, 13]))
    t0 = page.evaluate("() => { groovebox.setTrack(2); return groovebox.project.tracks[2].solo; }")
    chord('[data-key=b]', '[data-key=start]'); bsteps.append(('OPT+START schaltet Solo', page.evaluate("() => groovebox.project.tracks[2].solo") != t0))
    chord('[data-key=b]', '[data-key=start]'); bsteps.append(('OPT+START schaltet Solo zurück', page.evaluate("() => groovebox.project.tracks[2].solo") == t0))
    failed = [n for n, ok in bsteps if not ok]
    add(res, 'App', f'Chord-Brücke und Solo ({len(bsteps)} Aktionen)', not failed, ('fehlgeschlagen: ' + ', '.join(failed)) if failed else 'alle Aktionen wirken')

    # navigation: SELECT paths on the deck and the menu map
    nsteps = []
    page.evaluate("() => { groovebox.ui.instId = 2; groovebox.go('inst'); groovebox.dirty(); }")
    chord('[data-key=select]', '[data-key=down]'); nsteps.append(('INST mit Synth: SEL+↓ geht nicht zu PADS', st()['screen'] != 'pads'))
    nsteps.append(('ohne Kit kein L und D auf der Mini-Karte', all(c not in page.inner_text('#screen').split('\n')[13][38:41] for c in 'L') and 'D' not in page.inner_text('#screen').split('\n')[14][38:41]))
    page.evaluate("() => { groovebox.ui.instId = 1; groovebox.go('inst'); groovebox.dirty(); }")
    chord('[data-key=select]', '[data-key=down]'); nsteps.append(('INST mit Kit + SEL+↓ → PADS', st()['screen'] == 'pads'))
    chord('[data-key=select]', '[data-key=down]'); nsteps.append(('PADS + SEL+↓ → DRUM SYNTH', st()['screen'] == 'voice'))
    chord('[data-key=select]', '[data-key=up]'); nsteps.append(('DRUM SYNTH + SEL+↑ → PADS', st()['screen'] == 'pads'))
    # GROOVE: G stands above C on the mini-map, only while on CHAIN; SEL+↑ on CHAIN goes there
    def map_row(y): return page.inner_text('#screen').split('\n')[y]
    page.evaluate("() => { groovebox.go('song'); groovebox.dirty(); }"); time.sleep(0.1)
    no_g = 'G' not in map_row(11)[32:43] and 'G' not in map_row(13)[32:43]
    page.evaluate("() => { groovebox.go('chain'); groovebox.dirty(); }"); time.sleep(0.1)
    g_top = map_row(11)[35:36] == 'G'
    chord('[data-key=select]', '[data-key=up]'); to_g = st()['screen'] == 'groove'
    chord('[data-key=select]', '[data-key=down]'); back_c = st()['screen'] == 'chain'
    nsteps.append(('G über C, nur auf CHAIN; SEL+↑/↓ zwischen CHAIN und GROOVE', no_g and g_top and to_g and back_c))
    # the mini-map stands centred under TRACK LEVEL, the notes of the phrase centred under the map, with the same room above the map and below it
    was = page.evaluate("() => { const u = groovebox.ui, w = [!!u.rec, !!u.rehearse]; u.rec = u.rehearse = false; groovebox.dirty(); return w; }"); time.sleep(0.1)  # (REC and REHEARSAL stand in the line TRACK LEVEL)
    cen = page.evaluate("""() => { const s = document.querySelector('#screen'), lines = s.querySelectorAll('.ln');
      const box = (el) => el.getBoundingClientRect(); const span = [...lines[2].querySelectorAll('span')].find((x) => x.textContent.includes('TRACK LEVEL'));
      const letters = [...s.querySelectorAll('.s-m')]; if (!span || !letters.length) return null;
      const node = span.firstChild, i = node.textContent.indexOf('TRACK LEVEL'), rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 'TRACK LEVEL'.length);
      const h = rg.getBoundingClientRect(), l = Math.min(...letters.map((x) => box(x).left)), r = Math.max(...letters.map((x) => box(x).right));
      const roll = box(s.querySelector('.gfx.roll')), u = box(lines[0]).height / 17, above = Math.min(...letters.map((x) => box(x).top)) - box(lines[10]).bottom, below = roll.top - Math.max(...letters.map((x) => box(x).bottom));
      return { help: (h.left + h.right) / 2, map: (l + r) / 2, cell: box(lines[0]).width / 44, roll: (roll.left + roll.right) / 2, wide: roll.width / (r - l), above: above / u, below: below / u }; }""")
    # (above and below are measured from line to line; the letters begin lower in it than they end: 5 px)
    nsteps.append((f'Mini-Karte und Pianorolle mittig unter TRACK LEVEL, gleich breit, oben und unten gleich viel Platz {cen}', bool(cen) and 'HELP' not in page.inner_text('#screen') and abs(cen['help'] - cen['map']) < cen['cell'] * 0.25
                   and abs(cen['help'] - cen['roll']) < cen['cell'] * 0.25 and 0.9 < cen['wide'] < 1.1 and abs(cen['below'] - cen['above'] - 5) < 2, cen))
    page.evaluate("([r, h]) => { Object.assign(groovebox.ui, { rec: r, rehearse: h }); groovebox.dirty(); }", was)
    # left and right always go on, to the nearest view that way
    for frm, key, to in [('mixer', 'right', 'chain'), ('fx', 'right', 'chain'), ('pads', 'left', 'phrase'), ('mods', 'left', 'phrase'), ('project', 'right', 'chain')]:
        page.evaluate(f"() => {{ groovebox.go('song'); groovebox.go('{frm}'); groovebox.dirty(); }}")
        chord('[data-key=select]', f'[data-key={key}]'); nsteps.append((f'{frm.upper()} + SEL+{"→" if key == "right" else "←"} → {to.upper()}', st()['screen'] == to))
    # what is on the map where: V and E below S only there; from P two pages down (T, B), R beside T and J beside B only there; above P one page (N on a
    # note, else U); T, B and U everywhere while the phrase uses them
    where = page.evaluate("""async () => { const a = groovebox, u = a.ui, keep = JSON.stringify(a.project), p = a.project, wait = () => new Promise((r) => setTimeout(r, 60)), out = {};
      const shows = async (id) => { a.go(id); a.dirty(); await wait(); const lh = document.querySelector('#screen').getBoundingClientRect();
        return [...document.querySelectorAll('#screen .s-m')].map((x) => { const r = x.getBoundingClientRect(); return [x.textContent, Math.round(((r.left + r.right) / 2 - lh.left) / lh.width * 44 - 0.5), (r.top + r.bottom - 2 * lh.top) / 2 / lh.height * 21]; }).map(([c, x, y], _, l) => `${c}${x}:${14 + Math.round(y - l.find((z) => z[0] === 'C')[2])}`); }; // (14: the row of S C P I K)
      const only = (l, letters) => l.filter((x) => letters.includes(x[0])).sort().join(' ');
      delete p.machines; delete p.band; p.turing.forEach((t) => { t.mode = 0; }); delete p.motion; u.phraseId = 0x51; a.ensurePhrase(0x51); const ph = p.phrases[0x51];
      ph.forEach((s, i) => { delete s.locks; s.n = i ? null : 60; s.i = i ? null : 2; }); u.phrase.row = 1; u.phrase.col = 0;
      out.song = only(await shows('song'), 'VEUTRB'); out.mixS = only(await shows('mixer'), 'VE'); out.chain = only(await shows('chain'), 'VEUTRBJ'); out.fxC = only(await shows('fx'), 'VE');
      out.project = only(await shows('project'), 'VEUTRB'); out.phrase = only(await shows('phrase'), 'VENUTRBJ'); u.phrase.row = 0; out.note = only(await shows('phrase'), 'VENUTRBJ'); out.step = only(await shows('step'), 'NUTRBJ'); u.phrase.row = 1; out.turing = only(await shows('turing'), 'VEUTRBJ'); out.rhythm = only(await shows('rhythm'), 'VEUTRBJ'); out.band = only(await shows('band'), 'VEUTRBJ'); out.jam = only(await shows('jam'), 'VEUTRBJ'); out.inst = only(await shows('inst'), 'VEUTRB');
      p.machines = { 2: { ...(await import('./js/state/turing.js')).defaultMachine(2), mode: 1 } }; out.t = only(await shows('inst'), 'VEUTRB');
      p.machines[2].src = 'EUCLID'; out.r = only(await shows('song'), 'UTRBJ'); p.machines[2].mode = 0; out.off = only(await shows('song'), 'UTRB');
      ph[0].locks = [{ key: 'cutoff', value: 9, mode: 'LOCK' }]; out.u = only(await shows('inst'), 'UTRB'); delete ph[0].locks;
      const { bandOf } = await import('./js/state/band.js'), { assign } = await import('./js/ensemble/setup.js'); assign(p, 2, 'BASS', { tr: null }); bandOf(p).on = 1; out.b = only(await shows('mods'), 'UTRBJ'); bandOf(p).on = 0; out.bOff = only(await shows('mods'), 'UTRB');
      for (const k of Object.keys(p)) delete p[k]; Object.assign(p, JSON.parse(keep)); a.engine.reload?.(); a.go('song'); a.dirty(); await wait(); return out; }""")
    want = {'song': 'E33:16 V33:15', 'mixS': 'E33:16 V33:15', 'chain': '', 'fxC': 'E33:16 V33:15', 'project': '', 'phrase': 'B37:16 T37:15 U37:13', 'note': 'B37:16 N37:13 T37:15', 'step': 'B37:16 N37:13 T37:15 U37:12',
            'turing': 'B37:16 R35:15 T37:15 U37:13', 'rhythm': 'B37:16 R35:15 T37:15 U37:13', 'band': 'B37:16 J35:16 T37:15 U37:13', 'jam': 'B37:16 J35:16 T37:15 U37:13', 'inst': '',
            't': 'T37:15', 'r': 'T37:15', 'off': '', 'u': 'U37:13', 'b': 'B37:16', 'bOff': ''}
    nsteps.append(('Karte zeigt V und E nur bei S (auf C nicht), unter P höchstens T und B, R neben T und J neben B erst dort, darüber N oder U; T, B, U überall, wenn die Phrase sie nutzt', where == want, str({k: v for k, v in where.items() if v != want[k]})))
    # the beats in PHRASE: bold numbers and darker empty cells on 0, 4, 8 and C, also while the cursor is elsewhere
    beats = page.evaluate("""async () => { const a = groovebox; a.ui.phraseId = 0x51; a.ensurePhrase(0x51); a.ui.phrase.row = 1; a.go('phrase'); a.dirty(); await new Promise((r) => setTimeout(r, 80));
      const l = [...document.querySelectorAll('#screen .ln')].slice(3, 19), has = (el, c) => !!el.querySelector(c); const out = [l.map((x, i) => has(x, '.s-b') ? i : null).filter((x) => x !== null).join(), l.map((x, i) => has(x, '.s-q') ? i : null).filter((x) => x !== null).join()];
      delete a.project.phrases[0x51]; a.ui.phraseId = 0; a.go('song'); a.dirty(); return out; }""")
    nsteps.append(('PHRASE hebt 0, 4, 8 und C hervor', beats[1] == '0,4,8,12' and all(x in beats[0].split(',') for x in ['0', '4', '8', '12']) and len(beats[0].split(',')) <= 5, str(beats)))
    # PERFORM: SEL+← on SONG turns it on (badge, blinking F on the mini-map), SEL+→ turns it off
    page.evaluate("() => { groovebox.go('song'); groovebox.ui.perf = false; groovebox.dirty(); }")
    chord('[data-key=select]', '[data-key=left]')
    on = page.evaluate("() => groovebox.ui.perf") and 'PERFORM' in page.inner_text('#screen').split('\n')[0]
    nsteps.append(('SONG + SEL+← schaltet PERFORM ein', on))
    seen = set()
    for _ in range(6):
        seen.add('F' in page.inner_text('#screen').split('\n')[12][31:32]); time.sleep(0.2)
    nsteps.append(('F blinkt auf der Mini-Karte', seen == {True, False}))
    chord('[data-key=select]', '[data-key=left]'); nsteps.append(('nochmal SEL+← bleibt in PERFORM', page.evaluate("() => groovebox.ui.perf")))
    page.evaluate("() => { groovebox.go('mixer'); groovebox.dirty(); }")
    chord('[data-key=select]', '[data-key=left]'); nsteps.append(('MIXER + SEL+← → F (Song in PERFORM)', st()['screen'] == 'song' and page.evaluate("() => groovebox.ui.perf")))
    chord('[data-key=select]', '[data-key=right]'); nsteps.append(('SEL+→ beendet PERFORM', st()['screen'] == 'song' and not page.evaluate("() => groovebox.ui.perf")))
    time.sleep(0.5)
    nsteps.append(('ohne PERFORM kein F', all('F' not in l[31:32] for l in page.inner_text('#screen').split('\n')[11:14])))
    # the menu key: map and lists, no help entry; the ? key: help of the page; arrows reach neither
    page.locator('[data-menu]').click(); time.sleep(0.2)
    txt = page.inner_text('#screen'); nsteps.append(('Menü zeigt die Karte, ohne PERFORM und ohne HELP-Eintrag', all(w in txt for w in ['DRUMSYN', 'ALL KEYS']) and '[SONG]' in txt and 'PERFORM' not in txt and 'HELP' not in txt))
    for k in ['right', 'right', 'right', 'down']: press(f'[data-key={k}]')
    nsteps.append(('Cursor wandert zu PADS', '[PADS]' in page.inner_text('#screen')))
    press('[data-key=a]'); nsteps.append(('EDIT öffnet PADS', st()['screen'] == 'pads' and not page.evaluate("() => groovebox.ui.menu.open")))
    page.locator('[data-help]').click(); time.sleep(0.2)
    first = page.inner_text('#screen').split('\n')[0]
    nsteps.append(('? öffnet die Hilfe der Seite', 'HELP' in first and 'PADS' in first, first.strip()))
    page.evaluate("() => { groovebox.ui.menu.level = 'more'; groovebox.dirty(); }"); time.sleep(0.15)
    line1 = page.inner_text('#screen').split('\n')[1]
    nsteps.append(('MORE KEYS: Kopfzeile ohne Reste der Reiter', line1.strip() == 'MORE KEYS', line1))
    page.evaluate("() => { groovebox.ui.menu.level = 'help'; groovebox.dirty(); }"); time.sleep(0.15)
    page.locator('[data-item=tabman]').click(); time.sleep(0.15)
    txt = page.inner_text('#screen'); nsteps.append(('Tab MANUAL zeigt die Kategorien', 'COMMANDS' in txt and 'TURING' in txt))
    # the help of every page, of a kit and of each kind of drum: three lines about it, no key explained in half a sentence, no "A" that turns into EDIT
    cut = page.evaluate("""async () => { const { SCREENS } = await import('./js/screens/index.js'), { keyText } = await import('./js/ui/panel.js'), { kitPreset } = await import('./js/state/presets.js'), a = groovebox, u = a.ui, P = a.project, bad = [];
      const look = (w, h) => { let l = '', n = 1; for (const x of (h?.about ?? '').split(' ')) if ((l + ' ' + x).trim().length > 42) { n++; l = x; } else l += ' ' + x; if (n > 3) bad.push(w + ' ABOUT');
        for (const [k, v] of h?.keys ?? []) { const t = keyText(k); if ([...v].length > 42 - Math.max(15, [...t].length + 1) || /(IN|TAP|DRAG|ON) EDIT /.test(t)) bad.push(`${w}: ${t} ${v}`); } };
      for (const [k, s] of Object.entries(SCREENS)) look(k, s.help);
      const keep = [P.instruments[1], u.instId, u.voiceKit, u.pad, u.screen], kit = kitPreset('STUDIO'); P.instruments[1] = kit; u.instId = u.voiceKit = 1; u.pad = 0; look('INST KIT', SCREENS.inst.helpFor(a));
      for (let m = 8; m < 19; m++) { kit.pads[0].model = m; look('DRUM ' + m, SCREENS.voice.helpFor(a)); }
      [P.instruments[1], u.instId, u.voiceKit, u.pad, u.screen] = keep; return bad; }""")
    nsteps.append(('Hilfe: keine Zeile abgeschnitten', not cut, cut))
    man = page.evaluate("""async () => { const m = await import('./js/screens/menu.js'); const { MANUAL } = await import('./js/screens/manual.js');
      const all = MANUAL.map((c, i) => m.manualPages(i));
      return { pages: all.reduce((n, p) => n + p.length, 0), long: all.flat().filter((p) => p.length > 16).length,
        lonely: all.flat().filter((p) => p.length && p.at(-1).h).length, heads: all.flat(2).filter((l) => l.h).length,
        wide: all.flat(2).filter((l) => [...l.t].length > 42).length, at: MANUAL.findIndex((c) => c.title === 'COMMANDS') }; }""")
    nsteps.append(('Handbuch: Zwischenüberschriften, Seiten ≤ 16 Zeilen, keine Überschrift am Seitenende, höchstens 70 Seiten',
        man['heads'] >= 40 and man['long'] == 0 and man['lonely'] == 0 and man['wide'] == 0 and man['pages'] <= 70, man))
    # ? on a page, then MANUAL: the cursor stands on the chapter of this page, for INST on that of the instrument's type
    chap = page.evaluate("""async () => { const { chapterOf } = await import('./js/screens/menu.js'), { MANUAL } = await import('./js/screens/manual.js'), { SCREENS } = await import('./js/screens/index.js'), a = groovebox;
      const known = new Set(MANUAL.flatMap((c) => c.on)), none = Object.keys(SCREENS).filter((k) => !known.has(k));
      const at = (screen, type, perf) => MANUAL[chapterOf({ ui: { screen, perf, instId: 1 }, project: { instruments: { 1: { type } } } })].title;
      return { none, far: [...known].filter((k) => k !== 'perform' && !SCREENS[k.replace(/:.*/, '')]), at: [at('song'), at('song', '', true), at('inst', 'kit'), at('inst', 'choir'), at('inst', 'singer'), at('jam')] }; }""")
    nsteps.append(('MANUAL öffnet beim Kapitel der Seite, jede Seite hat eines', not chap['none'] and not chap['far'] and chap['at'] == ['SONG (S)', 'PERFORM (F)', 'DRUMS', 'SINGER', 'SINGER', 'JAM (J)'], chap))
    page.locator(f"[data-item=man{man['at']}]").click(); time.sleep(0.15)
    txt = page.inner_text('#screen'); nsteps.append(('Kategorie COMMANDS erklärt die Gruppen und Befehle', all(w in txt for w in ['THREE LETTERS', 'SEQUENCER', 'PAGE 1/'])))
    press('[data-key=right]'); nsteps.append(('Pfeil blättert', 'PAGE 2/' in page.inner_text('#screen')))
    press('[data-key=b]'); nsteps.append(('OPT zurück zum Inhalt', page.evaluate("() => groovebox.ui.menu.level") == 'manual'))
    press('[data-key=b]'); nsteps.append(('OPT schließt die Hilfe', not page.evaluate("() => groovebox.ui.menu.open")))
    page.locator('[data-menu]').click(); time.sleep(0.2)
    for k in ['down'] * 6 + ['up'] * 8 + ['left'] * 3: press(f'[data-key={k}]')
    nsteps.append(('Pfeile im Menü erreichen keine Hilfe', page.evaluate("() => groovebox.ui.menu.level") == 'map'))
    page.locator('[data-menu]').click(); time.sleep(0.2)
    nsteps.append(('Menü-Taste schließt', not page.evaluate("() => groovebox.ui.menu.open")))
    nsteps = [(n[0], n[1]) for n in nsteps]
    # regression: the only drum kit turned into a sampler froze the app (the pads view threw while drawing)
    fr = page.evaluate("""async () => { const a = groovebox; a.ui.instId = 1; a.go('inst'); a.ui.inst.row = 0;
      SCREENS_INPUT({ type: 'edit', dir: 'right' }); const kit = { type: a.project.instruments[1].type };
      a.goView('pads'); const blocked = a.ui.screen !== 'pads';
      a.go('pads'); a.dirty(); await new Promise((r) => setTimeout(r, 400)); const back = a.ui.screen;
      const t0 = performance.now(); let frames = 0; await new Promise((r) => { const f = () => { frames++; if (performance.now() - t0 < 300) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
      a.dirty(); await new Promise((r) => setTimeout(r, 100)); const drawn = document.querySelector('#screen').innerText.includes('INST');
      a.go('inst'); a.ui.inst.row = 0; SCREENS_INPUT({ type: 'edit', dir: 'left' }); const restored = a.project.instruments[1].type;
      a.go('song'); a.dirty(); return { blocked, back, frames, drawn, now: kit.type, restored }; }""".replace('SCREENS_INPUT', 'a.screenInput'))
    nsteps.append(('Kit → SYNTH: PADS gesperrt, App läuft weiter', fr['now'] == 'synth' and fr['blocked'] and fr['back'] == 'inst' and fr['drawn'] and fr['restored'] == 'kit'))
    failed = [n for n, ok in nsteps if not ok]
    add(res, 'App', f'Navigationskarte und Menü ({len(nsteps)} Schritte)', not failed, ('fehlgeschlagen: ' + ', '.join(failed)) if failed else 'alle Wege wie im Plan')

    # performance mode with the deck: PLAY plays only the cell under the cursor, SHIFT+PLAY takes a track out
    psteps = []
    page.evaluate("() => { const a = groovebox; a.ui.rec = false; a.go('song'); a.ui.perf = false; a.ui.song.row = 0; a.dirty(); }")
    press('[data-key=start]'); time.sleep(0.3)
    chord('[data-key=select]', '[data-key=left]'); time.sleep(0.1)
    psteps.append(('Wechsel in PERFORM stoppt den laufenden Song', page.evaluate("() => groovebox.ui.perf && !groovebox.player.playing"), ''))
    chord('[data-key=select]', '[data-key=right]')
    page.evaluate("() => { const a = groovebox; a.player.stop(); a.go('song'); a.ui.perf = false; a.ui.song.row = 2; a.ui.song.col = 3; a.dirty(); }")
    chord('[data-key=select]', '[data-key=left]')
    press('[data-key=start]'); time.sleep(0.3)
    s1 = page.evaluate("() => groovebox.player.live.map((x) => (x ? (x.stop ? 'stop' : x.cid) : 'song'))")
    c23, c21 = page.evaluate("() => [groovebox.project.song[2][3], groovebox.project.song[2][1]]")
    psteps.append(('START spielt nur die Zelle unter dem Cursor', s1[3] == c23 and all(v == 'stop' for i, v in enumerate(s1) if i != 3), ' '.join(map(str, s1))))
    page.evaluate("() => { groovebox.ui.song.col = 1; groovebox.dirty(); }")
    press('[data-key=start]')
    head = page.inner_text('#screen').split('\n')[2]
    blinks = set()
    for _ in range(6):
        blinks.add(page.inner_text('#screen').split('\n')[2][8:9]); time.sleep(0.15)
    psteps.append(('anstehende Spur: ▸ blinkt im Spurkopf', '▸' in head and blinks >= {'▸', ' '}, head.strip()))
    try:
        page.wait_for_function(f"() => groovebox.player.live[1] && groovebox.player.live[1].cid === {c21}", timeout=4000); ok = True
    except Exception:
        ok = False
    psteps.append(('zweite Spur steigt am Takt ein', ok, ''))
    page.evaluate("() => { groovebox.go('chain'); }"); time.sleep(0.2)
    psteps.append(('Ansichtswechsel stoppt nichts', page.evaluate("() => groovebox.player.playing"), ''))
    page.evaluate("() => { groovebox.go('song'); groovebox.ui.song.col = 3; groovebox.dirty(); }")
    chord('[data-key=select]', '[data-key=start]')
    head = page.inner_text('#screen').split('\n')[2]
    out = page.evaluate("() => !!(groovebox.player.liveCue[3] && groovebox.player.liveCue[3].out)")
    blinks = set()
    for _ in range(6):
        blinks.add(page.inner_text('#screen').split('\n')[2][14:15]); time.sleep(0.12)
    psteps.append(('SHIFT+PLAY: Spur geht raus, ▪ im Spurkopf', out and '▪' in blinks, str(blinks)))
    try:
        page.wait_for_function("() => groovebox.player.live[3] && groovebox.player.live[3].stop", timeout=15000); ok = True
    except Exception:
        ok = False
    still = page.evaluate("() => groovebox.player.live[1] && !groovebox.player.live[1].stop")
    psteps.append(('sie spielt ihre Chain zu Ende, die andere läuft weiter', ok and still, ''))
    # editing works as in SONG: EDIT on an empty cell inserts a chain
    page.evaluate("() => { groovebox.ui.song.row = 2; groovebox.ui.song.col = 7; groovebox.dirty(); }")
    empty = page.evaluate("() => groovebox.project.song[2][7] === null")
    press('[data-key=a]')
    psteps.append(('EDIT bearbeitet wie in SONG', empty and page.evaluate("() => groovebox.project.song[2][7] !== null"), ''))
    # a tap on a cell puts the cursor there
    # the screen redraws while playing, so read the zone's place in one go instead of through a locator
    box = page.evaluate("() => { const z = document.querySelector('.zone[data-songgrid]'); if (!z) return null; const r = z.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }")
    if box:
        page.mouse.click(box['x'] + box['width'] * 5.5 / 8, box['y'] + box['height'] * 4.5 / 16)
        cur = page.evaluate("() => [groovebox.ui.song.row - groovebox.ui.song.top, groovebox.ui.song.col]")
        psteps.append(('Antippen setzt den Cursor', cur == [4, 5], str(cur)))
    else:
        psteps.append(('Antippen setzt den Cursor', False, page.evaluate("() => groovebox.ui.screen + ' menu:' + groovebox.ui.menu.open + ' ' + document.querySelector('#screen').innerText.slice(0, 120)")))
    page.evaluate("() => { groovebox.ui.song.row = 2; groovebox.ui.song.col = 1; groovebox.dirty(); }")
    chord('[data-key=select]', '[data-key=start]')
    try:
        page.wait_for_function("() => !groovebox.player.playing", timeout=15000); ok = True
    except Exception:
        ok = False
    psteps.append(('letzte Spur raus: Wiedergabe endet von selbst', ok, ''))
    page.evaluate("() => { groovebox.undo(); groovebox.player.stop(); groovebox.go('song'); groovebox.ui.perf = false; groovebox.dirty(); }")
    failed = [n for n, ok, _ in psteps if not ok]
    add(res, 'App', f'Performance-Modus ({len(psteps)} Schritte)', not failed, ('fehlgeschlagen: ' + ', '.join(failed) + ' / ' + ' | '.join(d for _, _, d in psteps)) if failed else 'alles wie geplant')

    # REC twice: count-in from stop and while playing; pads show where the playback is
    rsteps = []
    page.evaluate("() => { groovebox.player.stop(); groovebox.go('song'); groovebox.ui.song.row = 0; if (groovebox.ui.rec) groovebox.toggleRec(); groovebox.dirty(); }")
    press('[data-rec]'); press('[data-rec]')
    r = page.evaluate("() => ({ playing: groovebox.player.playing, ci: groovebox.player.countInEnd - groovebox.engine.now, rec: groovebox.ui.rec })")
    rsteps.append(('REC×2 im Stand startet mit Count-in', r['playing'] and r['rec'] and r['ci'] > 0.5))
    time.sleep(2.2)
    page.evaluate("() => { groovebox.go('pads'); groovebox.dirty(); }"); time.sleep(0.3)
    line1 = page.inner_text('#screen').split('\n')[0]
    rsteps.append(('Pads zeigen BAR', 'BAR' in line1))
    press('[data-rec]'); press('[data-rec]'); press('[data-rec]')
    r = page.evaluate("() => ({ ci: groovebox.player.countInEnd - groovebox.engine.now, rec: groovebox.ui.rec })")
    rsteps.append(('REC×2 beim Spielen: Aufnahme ab nächstem Takt', r['rec'] and r['ci'] > 0.25))
    page.evaluate("() => { groovebox.player.stop(); if (groovebox.ui.rec) groovebox.toggleRec(); }")
    failed = [n for n, ok in rsteps if not ok]
    add(res, 'App', f'Count-in und Pads-Position ({len(rsteps)} Schritte)', not failed, ('fehlgeschlagen: ' + ', '.join(failed)) if failed else 'alles wie geplant')

    # CLIP shows when the mix goes over 0 dBFS
    page.evaluate("() => { const e = groovebox.engine, o = e.ctx.createOscillator(), g = e.ctx.createGain(); g.gain.value = 3; o.connect(g).connect(e.masterG); o.start(); o.stop(e.ctx.currentTime + 0.3); groovebox.go('song'); groovebox.dirty(); }")
    time.sleep(0.25)
    clip = 'CLIP' in page.inner_text('#screen')
    add(res, 'App', 'CLIP-Anzeige bei Übersteuerung', clip, 'erscheint über den Pegeln' if clip else 'nicht erschienen')

    # layout from 320 to 430 px
    for w, h in VIEWPORTS:
        page.set_viewport_size({'width': w, 'height': h}); time.sleep(0.35)
        L = page.evaluate("""() => { const W = document.querySelector('.window').getBoundingClientRect();
          const D = document.querySelector('#deck svg').getBoundingClientRect(); const de = document.documentElement;
          const T = document.querySelector('.topbar').getBoundingClientRect();
          return { left: W.left, right: W.right, tl: T.left, tr: T.right, deckH: D.height, deckBottom: D.bottom, sw: de.scrollWidth, sh: de.scrollHeight }; }""")
        cut = []
        if L['left'] < -0.5 or L['right'] > w + 0.5: cut.append(f"Display {L['left']:.0f}…{L['right']:.0f} px")
        if L['sw'] > w + 1: cut.append(f'Seite {L["sw"]} px breit')
        if abs(L['tl'] - L['left']) > 1 or abs(L['tr'] - L['right']) > 1: cut.append(f"obere Leiste {L['tl']:.0f}…{L['tr']:.0f} px, Display {L['left']:.0f}…{L['right']:.0f} px")
        if L['sh'] > h + 1 or L['deckBottom'] > h + 1: cut.append(f'Seite {L["sh"]} px hoch')
        opt = page.evaluate("() => { const r = document.querySelector('[data-key=b] .k-hit').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }")
        if w >= 360 and min(opt) < 64: cut.append(f'OPTION nur {opt[0]}×{opt[1]} px')
        # the D-pad's left side halfway between REC/REH and the display's left edge, EDIT/PLAY's right side
        # halfway between the octave keys and the display's right edge (visible outlines)
        E = page.evaluate("""() => { const ext = (sel) => { let l = 1e9, r = -1e9; for (const e of document.querySelectorAll(sel)) { const b = e.getBoundingClientRect(); if (!b.width) continue; l = Math.min(l, b.left); r = Math.max(r, b.right); } return [l, r]; };
          const f = document.querySelector('.window').getBoundingClientRect();
          return { fl: f.left, fr: f.right, oct: ext('[data-oct] .k-line'), rec: ext('[data-rec] .k-line'), edit: ext('[data-key="a"] .k-line'), play: ext('[data-key="start"] .k-line'), dpad: ext('.dpad .k-line') }; }""")
        mid_r, mid_l = (E['oct'][1] + E['fr']) / 2, (E['rec'][0] + E['fl']) / 2
        off = max(abs(E['edit'][1] - mid_r), abs(E['play'][1] - mid_r), abs(E['dpad'][0] - mid_l))
        if off > 2: cut.append(f"Tasten nicht mittig: rechts {E['edit'][1]:.1f}/{E['play'][1]:.1f} statt {mid_r:.1f}, Kreuz {E['dpad'][0]:.1f} statt {mid_l:.1f} px")
        detail = (', '.join(cut) + '; ' if cut else '') + f"Bedienfeld {L['deckH']:.0f} px hoch, OPTION {opt[0]}×{opt[1]} px"
        if cut and w == KNOWN_NARROW:
            add(res, 'Layout', f'{w}×{h}', False, detail + ' (Skalierung unter 360 px kommt in Phase 1)', status='known')
        else:
            add(res, 'Layout', f'{w}×{h}', not cut, detail)

    # the piano auditions the sound under the cursor in the sample list and the preset list, at its note
    au = page.evaluate("""() => { const a = groovebox, e = a.engine; const calls = [];
      const keep = [e.auditionSample, e.audition];
      e.auditionSample = (id, n) => calls.push(['S', id, n]); e.audition = (o, k, n) => calls.push(['P', k, n]);
      a.go('samples'); a.ui.samples.row = 3; a.pianoDown(64); a.pianoUp(64);
      a.ui.presets = { cat: 'synth', shelf: 0, side: 1, row: 1, top: 0, back: 'inst' }; a.go('presets'); const hadPresets = a.ui.screen === 'presets';
      if (hadPresets) { a.pianoDown(55); a.pianoUp(55); }
      [e.auditionSample, e.audition] = keep; a.go('song'); a.dirty(); return { calls, hadPresets }; }""")
    ok = any(c[0] == 'S' and c[2] == 64 for c in au['calls']) and (not au['hadPresets'] or any(c[0] == 'P' and c[2] == 55 for c in au['calls']))
    add(res, 'App', 'Piano hört Samples und Presets auf seiner Note vor', ok, str(au))

    # presets of SYNTH: kinds of sound on the left (a tap or ↑↓), their presets on the right (→); a preset plays at its own
    # note and loads with the engine it is made for, with its modulators, without the list's group and note
    cl = page.evaluate("""async () => { const a = groovebox, e = a.engine, id = a.ui.instId, keep = JSON.stringify(a.project.instruments[id]), draw = () => new Promise((r) => { a.dirty(); requestAnimationFrame(() => requestAnimationFrame(r)); });
      const calls = [], aud = e.audition; e.audition = (o, k, n) => calls.push([k, n]); const tap = async (k) => { document.querySelector(`[data-ptab="${k}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })); await draw(); }, text = () => document.getElementById('screen').innerText;
      a.ui.presets = { cat: 'synth', shelf: 1, row: 0, side: 0, top: 0, back: 'inst' }; a.go('presets'); await draw(); const kinds = ['LEAD', 'BASS', 'KEYS', 'STRINGS', 'YOURS', 'REESE', 'FM BASS', 'MODELS'].every((w) => text().includes(w));
      await tap('k6'); const shelf = text().includes('VIOLIN') && !text().includes('REESE'); await tap('r1'); a.screenInput({ type: 'play' }); a.screenInput({ type: 'a' });
      const v = a.project.instruments[id], violin = { type: v.type, name: v.name, lfo: v.mods?.[1]?.type === 'lfo' && v.mods[1].dest === 'pitch', extra: 'group' in v || 'note' in v, back: a.ui.screen };
      a.ui.presets = { cat: 'synth', shelf: 3, row: 2, side: 1, top: 0, back: 'inst' }; a.go('presets'); a.screenInput({ type: 'a' });
      const ens = { type: a.project.instruments[id].type, name: a.project.instruments[id].name };
      e.audition = aud; a.project.instruments[id] = JSON.parse(keep); e.instrumentReplaced(id); a.go('song'); a.dirty();
      return { kinds, shelf, calls, violin, ens }; }""")
    ok = (cl['kinds'] and cl['shelf'] and ['fm', 69] in cl['calls'] and cl['violin'] == {'type': 'fm', 'name': 'VIOLIN', 'lfo': True, 'extra': False, 'back': 'inst'} and cl['ens'] == {'type': 'synth', 'name': 'ENSEMBLE'})
    add(res, 'App', 'Presets von SYNTH: links die Art des Klangs, rechts ihre Presets, Vorhören auf eigener Note, Laden setzt die Engine', ok, str(cl))

    # KNOBS: a CLASSIC preset loads with its own six knobs on the INST page; EDIT+→ turns one (the parameters move,
    # the info line says which), DEL puts it back, A on TYPE and a tap on PARAMS/KNOBS switch to the engine's
    # parameter list and back; the instrument from before has its own page again
    kn = page.evaluate("""async () => { const a = groovebox, u = a.ui;
      const id = u.instId, keep = JSON.stringify(a.project.instruments[id]);
      const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      u.presets = { cat: 'synth', shelf: 6, side: 1, row: 1, top: 0, back: 'inst' }; a.go('presets'); a.screenInput({ type: 'a' });
      a.go('inst'); u.inst.row = 3; u.inst.kcol = 0; u.msg = null; a.dirty(); await draw();
      const inst = a.project.instruments[id], t0 = document.getElementById('screen').innerText;
      const shows = ['PRESSURE', 'BOW SPD', 'VIBRATO', 'VIB DLY', 'BOW POS', 'LEGATO'].every((w) => t0.includes(w)) && !t0.includes('ALGO');
      const fb0 = inst.p.fb; a.screenInput({ type: 'edit', dir: 'up' }); await draw();
      const turned = inst.p.fb > fb0 && inst.p.l2 > 95, said = document.getElementById('screen').innerText.includes('PRESSURE +13');
      a.screenInput({ type: 'del' }); const reset = inst.p.fb === fb0 && inst.p.l2 === 95;
      u.inst.row = 0; u.inst.tcol = 0; a.screenInput({ type: 'a' }); a.dirty(); await draw();
      const params = document.getElementById('screen').innerText.includes('ALGO');
      document.querySelector('[data-instview="knobs"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })); a.dirty(); await draw();
      const back = document.getElementById('screen').innerText.includes('PRESSURE');
      a.project.instruments[id] = JSON.parse(keep); a.engine.instrumentReplaced(id); a.dirty(); await draw();
      const plain = !document.getElementById('screen').innerText.includes('PRESSURE');
      u.inst.row = 3; a.go('song');
      return { shows, turned, said, reset, params, back, plain }; }""")
    add(res, 'App', 'Regler: CLASSIC-Preset lädt mit 6 eigenen Reglern, EDIT+→ dreht, DEL zurück, A auf TYPE / Tipp wechselt zu den Parametern', all(kn.values()), str(kn))

    # ACOUSTIC: legacy TEST still shows its INST
    # page; the mini piano and the preview play it in real time (measured at the voice's output);
    # LOAD opens its playable factory preset list
    ac = page.evaluate("""async () => { const a = groovebox, u = a.ui, e = a.engine; const { migrateInst } = await import('./js/state/migrate.js');
      const draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const id = 0x3e, keep = a.project.instruments[id], keepId = u.instId;
      a.project.instruments[id] = migrateInst({ type: 'acoustic', name: 'TEST' }); a.project.instruments[id].p.decay = 230;
      u.instId = id; a.go('inst'); u.inst.row = 0; u.msg = null; a.dirty(); await draw();
      const t = document.getElementById('screen').innerText, shown = t.includes('ACOUSTIC') && t.includes('HARDNESS');
      e.unlock(); await e.loadWorklet();
      const level = async (play) => {
        play(); await sleep(40);
        let peak = 0;
        for (const v of [...e.voices.values()].filter((x) => x.instId === id && x.node)) {
          const an = e.ctx.createAnalyser(); an.fftSize = 2048; v.modVca.connect(an); await sleep(80);
          const b = new Float32Array(2048); an.getFloatTimeDomainData(b); for (const x of b) peak = Math.max(peak, Math.abs(x)); v.modVca.disconnect(an);
        }
        return +peak.toFixed(4); };
      const piano = await level(() => a.pianoDown(69)); a.pianoUp(69);
      const preview = await level(() => e.preview(id, 69));
      u.inst.row = 2; u.inst.col = 0; a.screenInput({ type: 'a' }); await draw();
      const list = u.screen === 'presets' && !!u.presets && ['UPRIGHT', 'GUITAR', 'WINDS', 'YOURS'].every((w) => document.getElementById('screen').innerText.includes(w));
      document.querySelector('[data-ptab="k3"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })); await draw(); document.querySelector('[data-ptab="r0"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })); await draw();
      a.screenInput({ type: 'a' }); await draw();
      const loaded = a.project.instruments[id].type === 'acoustic' && a.project.instruments[id].p.model === 1;
      const text = () => document.getElementById('screen').innerText, top = async () => { u.inst.row = 0; u.inst.tcol = 0; a.screenInput({ type: 'a' }); await draw(); };
      const knobPage = text().includes('PICK') && !text().includes('PLUCK POS'); await top(); // it opens with its knobs; EDIT on the first line shows every value
      const newParams = text().includes('PLUCK POS'); await top();
      u.inst.row = 2; u.inst.col = 0; a.screenInput({ type: 'a' });
      Object.assign(u.presets, { shelf: 5, row: 0, side: 1 }); a.screenInput({ type: 'a' }); await draw();
      const violin = a.project.instruments[id].p.model === 5 && u.kbdBase === 72; await top();
      u.inst.row = 4; a.screenInput({type:'edit',dir:'left'});
      const free = a.project.instruments[id].p.range === 0;
      const plain = (() => { u.inst.row = 2; u.inst.col = 0; a.screenInput({type:'a'}); a.screenInput({type:'move',dir:'right'}); const t = u.presets.tab; a.screenInput({type:'b'}); return t !== 'solo' && t !== 'vocal'; })();
      // the types go round; none of the old ones is among them, and the choir is a preset of SINGER
      u.inst.row = 0; u.inst.tcol = 0; const kinds = []; for (let k = 0; k < 9 && a.project.instruments[id].type !== 'singer'; k++) { a.screenInput({type:'edit',dir:'right'}); kinds.push(a.project.instruments[id].type); }
      const vocalTab = kinds.at(-1) === 'singer' && !kinds.some((x) => x === 'choir' || x === 'vocoder');
      u.inst.row = 2; u.inst.col = 0; a.screenInput({type:'a'}); await draw();
      const vtext = document.getElementById('screen').innerText, vocal = ['CHOIR', 'CHOIR F', 'CHOIR M'].every((x) => vtext.includes(x)) && !vtext.includes('SOLO MALE'); a.screenInput({type:'b'});
      a.project.instruments[id] = keep; e.instrumentReplaced(id); u.instId = keepId; a.go('song');
      return { shown, pm: !!e.pm, running: e.ctx.state, piano, preview, list, loaded, newParams, knobPage, violin, free, plain, vocalTab, vocal }; }""")
    add(res, 'App', 'ACOUSTIC: INST-Seite, Mini-Piano, Vorhören und Presets laden; der Chor ist ein Preset von SINGER, kein eigener Typ', ac['shown'] and ac['pm'] and ac['piano'] > 0.001 and ac['preview'] > 0.001 and ac['list'] and ac['loaded'] and ac['newParams'] and ac['knobPage'] and ac['violin'] and ac['free'] and ac['plain'] and ac['vocalTab'] and ac['vocal'], str(ac))

    # the export windows (PROJECT > TRANSFER, WAV MIX and WAV STEMS): their rows, EXPERT opens and closes, channels
    # toggle (only those with chains), and the exports themselves: names, files, bit depth, rate, loops
    ex = page.evaluate("""async () => { const a = groovebox; a.player.stop();
      const { decodeWav } = await import('./js/state/wav.js'); const { exportRows } = await import('./js/screens/export.js');
      const { renderPlan, tracksInSong } = await import('./js/audio/render.js');
      const keepSong = JSON.stringify(a.project.song), keepEx = JSON.stringify(a.ui.export);
      a.project.song = a.project.song.map((r, i) => (i === 0 ? r : r.map(() => null))); // one row: short renders
      a.go('transfer'); a.pick('EXPORT', 'WAV MIX'); a.press();
      const s = a.ui.export, opened = a.ui.screen === 'export' && s.as === 1 && s.row === 0; s.expert = false;
      const rowsMix = exportRows(s).join(' ');
      s.row = exportRows(s).indexOf('expert'); a.screenInput({ type: 'a' }); const rowsExpert = exportRows(s).join(' ');
      a.screenInput({ type: 'a' }); const closed = !s.expert;
      a.screenInput({ type: 'b' }); a.pick('EXPORT', 'WAV STEMS'); a.press(); const rowsCh = exportRows(s).join(' ');
      const used = tracksInSong(a.project), unused = [0, 1, 2, 3, 4, 5, 6, 7].find((t) => !used.includes(t));
      s.row = exportRows(s).indexOf('tracks'); a.screenInput({ type: 'edit', dir: 'down' }); const none = s.tracks.every((x) => !x);
      a.screenInput({ type: 'edit', dir: 'up' }); const all = used.every((t) => s.tracks[t]) && s.tracks.filter(Boolean).length === used.length;
      s.tcol = used[0]; a.screenInput({ type: 'a' }); const off = !s.tracks[used[0]]; a.screenInput({ type: 'a' });
      let unusedStays = true; if (unused !== undefined) { s.tcol = unused; a.screenInput({ type: 'a' }); unusedStays = !s.tracks[unused]; }
      // channels, one per file: the first two used, 2 loops, seamless, 16 bit, 44.1 kHz
      s.tracks = [0, 1, 2, 3, 4, 5, 6, 7].map((t) => used.slice(0, 2).includes(t)); Object.assign(s, { files: 0, loops: 2, end: 1, bits: 1, rate: 1 });
      a.downloads = []; s.row = exportRows(s).indexOf('go'); a.screenInput({ type: 'a' });
      const t0 = performance.now(); while (!a.ui.rendering && performance.now() - t0 < 2000) await new Promise((r) => setTimeout(r, 20));
      while (a.ui.rendering) await new Promise((r) => setTimeout(r, 50));
      const stems = await Promise.all(a.downloads.map(async (d) => { const w = decodeWav(await d.blob.arrayBuffer()); return { name: d.name, bits: w.bits, rate: w.sampleRate, n: w.channels[0].length }; }));
      const plan = renderPlan(a.project, { loops: 2, end: 'seamless' });
      // the whole mix, 1 loop ringing out, AUTO (24 bit), 48 kHz
      Object.assign(s, { as: 1, loops: 1, end: 0, bits: 0, rate: 0 }); a.downloads = []; s.row = exportRows(s).indexOf('go'); a.screenInput({ type: 'a' });
      const t1 = performance.now(); while (!a.ui.rendering && performance.now() - t1 < 2000) await new Promise((r) => setTimeout(r, 20));
      while (a.ui.rendering) await new Promise((r) => setTimeout(r, 50));
      const mix = await Promise.all(a.downloads.map(async (d) => { const w = decodeWav(await d.blob.arrayBuffer()); return { name: d.name, bits: w.bits, rate: w.sampleRate, sec: w.channels[0].length / w.sampleRate }; }));
      // the groovebox file, right from TRANSFER
      a.screenInput({ type: 'b' }); a.pick('EXPORT', 'PROJECT'); a.downloads = []; a.press();
      const t2 = performance.now(); while (!a.downloads.length && performance.now() - t2 < 3000) await new Promise((r) => setTimeout(r, 20));
      const file = a.downloads.map((d) => d.name);
      a.screenInput({ type: 'b' }); const back = a.ui.screen === 'project';
      a.project.song = JSON.parse(keepSong); a.ui.export = JSON.parse(keepEx); a.go('song'); a.dirty();
      return { opened, rowsMix, rowsExpert, closed, rowsCh, none, all, off, unusedStays, stems, passSec: plan.seconds, mix, file, back }; }""")
    stems_ok = (len(ex['stems']) == 2 and all(x['bits'] == 16 and x['rate'] == 44100 and '-x2-loop-' in x['name'] and x['name'].endswith('bpm.wav') for x in ex['stems'])
                and all(abs(x['n'] - round(2 * ex['passSec'] * 44100)) <= 1 for x in ex['stems']))
    mix_ok = len(ex['mix']) == 1 and ex['mix'][0]['bits'] == 24 and ex['mix'][0]['rate'] == 48000 and '-mix-' in ex['mix'][0]['name'] and ex['mix'][0]['sec'] >= ex['passSec']
    ok = (ex['opened'] and ex['rowsMix'] == 'loops expert go' and ex['rowsExpert'] == 'loops expert bits rate end go' and ex['closed']
          and ex['rowsCh'] == 'loops tracks files expert go' and ex['none'] and ex['all'] and ex['off'] and ex['unusedStays'] and stems_ok and mix_ok
          and len(ex['file']) == 1 and ex['file'][0].endswith('.groovebox.json') and ex['back'])
    add(res, 'App', 'Export-Fenster: Datei, ganzer Mix, Channels (einzeln), Loops, Experten (Bit, Rate, Ende), Dateien richtig', ok, str(ex))

    # TURING: LOCK freezes the notes just played (the loop repeats them), again goes back
    tl = page.evaluate("""async () => { const a = groovebox; a.player.stop(); a.ui.track = 3; const tm = a.project.turing[3];
      Object.assign(tm, { mode: 1, len: 4 }); a.go('turing'); a.ui.turing = { row: 0 }; a.ui.song.row = 2; a.player.start({ mode: 'song', row: 2 });
      await new Promise((r) => setTimeout(r, 900)); document.querySelector('[data-tmlock]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7 }));
      const locked = tm.knob === 100 && tm.rnd === 0; const h0 = a.player.tmHist[3].slice(-4).map((o) => o.n).join(' ');
      // two rounds after the lock (counted in steps, not in time): the same four, and they are the four that were heard
      const at = a.player.stepIndex; for (let i = 0; i < 400 && a.player.stepIndex < at + 9; i++) await new Promise((r) => setTimeout(r, 25)); const h1 = a.player.tmHist[3].slice(-8).map((o) => o.n);
      const loops = h1.length === 8 && h1.slice(0, 4).join(' ') === h1.slice(4).join(' ') && `${h0} ${h0}`.includes(h1.slice(4).join(' '));
      a.screenInput({ type: 'a' }); a.screenInput({ type: 'aUp', tap: true }); const back = tm.knob === 80; a.player.stop(); tm.mode = 0; a.go('song');
      return { locked, loops, back, h0, h1: h1.join(' ') }; }""")
    add(res, 'App', 'Turing: LOCK fängt die letzten Töne ein und lässt sie loopen', tl['locked'] and tl['loops'] and tl['back'], str(tl))

    # the demo songs are behind LEARN, and LOAD leads there too
    dm = page.evaluate("""async () => { const a = groovebox; a.go('projects'); a.ui.projects = { row: 999 }; a.dirty(); await new Promise((r) => setTimeout(r, 100)); a.press(); const there = a.ui.screen === 'demos'; a.dirty(); await new Promise((r) => setTimeout(r, 100));
      const txt = document.querySelector('#screen').innerText; const names = ['DUSTY CRATES', 'VELVET HOUR', 'ROLLING SOUL'].filter((n) => txt.includes(n));
      return { names, there }; }""")
    add(res, 'App', 'Demo-Songs unter LEARN/DEMOS, auch von LOAD aus', len(dm['names']) == 3 and dm['there'], str(dm))

    # TURING: a swipe over the big knob turns it, and the drawn knob follows every move (not only at the end)
    page.evaluate("async () => { const { editMachine } = await import('./js/screens/turing.js'); const a = groovebox; a.player.stop(); a.ui.track = 3; a.go('turing'); a.ui.turing = { row: 0 }; const tm = window.TM = editMachine(a); tm.knob = 0; tm.rnd = 100; tm.dbl = 0; a.dirty(); }"); time.sleep(0.15)
    c = page.evaluate("() => { const z = document.querySelector('.zone[data-enc]'); const r = z.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }")
    knob_draw = "() => [...document.querySelector('#screen svg').querySelectorAll('rect.px-a')].slice(-2).map((r) => r.getAttribute('x') + ',' + r.getAttribute('y')).join(' ')"
    kv, drawn = [], [page.evaluate(knob_draw)]
    page.mouse.move(c['x'], c['y']); page.mouse.down()
    for k in range(1, 9):
        page.mouse.move(c['x'], c['y'] - 6 * k); time.sleep(0.05)
        kv.append(page.evaluate("() => TM.knob")); drawn.append(page.evaluate(knob_draw))
    page.mouse.up()
    follows = all(kv[i] < kv[i + 1] for i in range(len(kv) - 1)) and all(drawn[i] != drawn[i + 1] for i in range(len(drawn) - 1))
    add(res, 'App', 'Turing: Wischen dreht den Regler, die Zeichnung folgt jeder Bewegung', follows, 'Werte ' + ' '.join(map(str, kv)))
    page.evaluate("() => { delete groovebox.project.machines; groovebox.go('song'); }")

    # rehearsal: the piano sounds but writes nothing (step entry in PHRASE stays off)
    rh = page.evaluate("""() => { const a = groovebox; a.ui.phraseId = 0x43; a.ensurePhrase(0x43); a.project.phrases[0x43][0].n = null;
      a.go('phrase'); a.ui.phrase.row = 0; a.ui.phrase.col = 0; document.querySelector('[data-reh]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 }));
      const on = a.ui.rehearse; a.pianoDown(62); a.pianoUp(62); const untouched = a.project.phrases[0x43][0].n === null;
      a.toggleRehearsal(); a.pianoDown(62); a.pianoUp(62); const written = a.project.phrases[0x43][0].n === 62; a.go('song'); return { on, untouched, written }; }""")
    add(res, 'App', 'Rehearsal: Tasten klingen, schreiben nichts', all(rh.values()), str(rh))

    # delete in the note column clears the whole step; an erase sweep never writes OFF
    dl = page.evaluate("""() => { const a = groovebox; a.ui.phraseId = 0x42; a.ensurePhrase(0x42); const ph = a.project.phrases[0x42];
      Object.assign(ph[0], { n: 60, v: 0x40, i: 2, fx: [{ c: 'CUT', a: 0x20 }, null, null] }); a.go('phrase'); a.ui.phrase.row = 0; a.ui.phrase.col = 0;
      a.screenInput({ type: 'del' }); const cleared = ph[0].n === null && ph[0].v === null && ph[0].i === null && !ph[0].fx.some(Boolean);
      a.ui.phrase.row = 1; a.screenInput({ type: 'del', sweep: true }); const noOff = ph[1].n === null;
      a.screenInput({ type: 'del' }); const off = ph[1].n === -1; a.go('song'); return { cleared, noOff, off }; }""")
    add(res, 'App', 'Löschen: Notenspalte leert den Step, Wischen schreibt kein OFF', all(dl.values()), str(dl))

    # capture: notes played while stopped land in the phrase, timed in steps
    cap = page.evaluate("""async () => { const a = groovebox; a.player.stop(); a.forgetCapture(); a.ui.instId = 2; a.ui.phraseId = 0x40; a.ensurePhrase(0x40); a.go('inst');
      const sd = a.engine.stepDur() * 1000; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const [n, k] of [[60, 0], [63, 2], [67, 4]]) { if (k) await wait(sd * 2); a.pianoDown(n); a.pianoUp(n); }
      const got = a.captureNotes(); const ph = a.project.phrases[0x40];
      return { got, steps: ph.map((st, i) => st.n !== null ? i + ':' + st.n : null).filter(Boolean).join(' ') }; }""")
    add(res, 'App', 'Capture: gerade gespielte Noten in die Phrase', cap['got'] == 3 and cap['steps'] == '0:60 2:63 4:67', str(cap))

    # New recordings keep signed timing and gate outside the three command slots.
    lr = page.evaluate("""async () => { const a = groovebox, p = a.project, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const keep = JSON.stringify(p.rec); a.engine.unlock(); a.player.stop(); a.ui.instId = 2; a.ui.track = 3; a.go('phrase');
      delete p.rec.strength; p.rec.quant = 1; p.rec.countIn = 0; a.ui.rec = true; a.player.start({ mode: 'phrase', track: 3, phraseId: a.ui.phraseId }, 0);
      const sd = a.engine.stepDur() * 1000; const till = async (ok) => { for (let i = 0; i < 2000 && !ok(); i++) await wait(10); };
      // (what is played before the start is heard is not recorded: wait for the sound, not for the player, which is ahead of it)
      await till(() => a.player.playing && a.engine.heard > (a.player.countInEnd ?? Infinity) + 3 * sd / 1000); a.pianoDown(62); await wait(sd * 0.3); a.pianoUp(62); await till(() => p.phrases[a.ui.phraseId].some((st) => st.n === 62 && st.len));
      a.player.stop(); a.ui.rec = false; Object.assign(p.rec, JSON.parse(keep));
      const codes = p.phrases[a.ui.phraseId].flatMap((st) => st.fx.filter(Boolean).map((f) => f.c));
      const note = p.phrases[a.ui.phraseId].find(st => st.n===62 && st.len && Number.isInteger(st.micro));
      return { micro: note?.micro ?? null, len: note?.len ?? 0, single: codes.filter((c) => c.length !== 3), cells: p.phrases[a.ui.phraseId].map((st, i) => (st.n === null ? 0 : [i, st.n, st.len, st.micro, st.i])).filter(Boolean), said: a.ui.msg?.text }; }""")
    add(res, 'App', 'Live-Aufnahme speichert Timing und Länge separat', not lr['single'] and lr['micro'] is not None and abs(lr['micro']) <= 48 and lr['len'] > 0, str(lr))

    quiet_console(res, 'Seiten', errors)
    ctx.close()
    return res


def clock_checks(browser, base):
    """What goes by a real clock: the player's lookahead with a slow processor, quick taps with several fingers. check.py runs it alone."""
    res = []
    ctx, page, errors, cdp, centre, press, chord, st = phone(browser, base)
    # scheduler inside the app, screen redrawing, CPU throttled 4x
    page.evaluate("""() => { window.__head = []; const p = groovebox.player; const orig = p.schedule.bind(p);
      p.schedule = function () { orig(); if (p.playing) window.__head.push(p.next - p.e.now); };
      groovebox.engine.unlock(); }""")
    time.sleep(0.4)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    page.evaluate("() => { groovebox.player.skipped = 0; groovebox.player.start({ mode: 'song', row: 0 }); }")
    time.sleep(6)
    r = page.evaluate("() => { const h = window.__head; return { n: h.length, min: Math.min(...h), skipped: groovebox.player.skipped ?? 0, state: groovebox.engine.ctx.state }; }")
    page.evaluate("() => groovebox.player.stop()")
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
    ok = r['state'] == 'running' and r['n'] > 100 and r['min'] > 0 and r['skipped'] == 0
    add(res, 'Scheduler', 'Vorlauf in der App, 4× CPU-Drosselung (6 s)', ok, f"{r['n']} Ticks, kleinster Vorlauf {r['min'] * 1000:.0f} ms, {r['skipped']} Sprünge, Audio {r['state']}")

    # undo gesture: two fingers on the screen, tapped twice quickly (real touch events through CDP)
    def tap(points, hold=0.04):
        for n in range(1, len(points) + 1):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [dict(pt, id=k + 1) for k, pt in enumerate(points[:n])]})
        time.sleep(hold); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    def gesture(points, gap=0.08, times=2):
        for k in range(times):
            tap(points); time.sleep(gap if k < times - 1 else 0)
        time.sleep(0.15)
    box = page.evaluate("() => { const r = document.querySelector('#screen').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }")
    mid = [{'x': box[0] + box[2] * 0.35, 'y': box[1] + box[3] * 0.5}, {'x': box[0] + box[2] * 0.6, 'y': box[1] + box[3] * 0.55}]
    setup = "(bpm) => { const a = groovebox; a.go('song'); a.ui.menu.open = false; a.snapshot(); a.project.bpm = bpm; a.ui.msg = null; a.dirty(); }"
    bpm = lambda: page.evaluate("() => groovebox.project.bpm")
    page.evaluate(setup, 177); b0 = page.evaluate("() => groovebox.undoCount()"); gesture(mid)
    undone = bpm() != 177 and 'UNDONE' in (page.evaluate("() => groovebox.ui.msg?.text ?? ''"))
    page.evaluate(setup, 166); gesture(mid, times=1); time.sleep(0.5); one = bpm() == 166
    gesture(mid, gap=0.7); slow = bpm() == 166
    gesture(mid[:1]); single = bpm() == 166
    # the first finger lands on an effect slot (which switches it and takes a snapshot): both come back
    page.evaluate("() => { const a = groovebox; a.goView('fx'); a.snapshot(); a.project.bpm = 155; a.dirty(); }"); time.sleep(0.2)
    slot = page.evaluate("() => { const z = document.querySelector('.zone[data-fxslot]'); if (!z) return null; const r = z.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }")
    before = page.evaluate("() => JSON.stringify(groovebox.project.fx)")
    if slot: gesture([{'x': slot[0], 'y': slot[1]}, mid[1]])
    after = page.evaluate("() => JSON.stringify(groovebox.project.fx)")
    zone = bool(slot) and before == after and bpm() == 166
    # two fingers on the drum pads (L) stay a musical double hit: four hits, no undo
    page.evaluate("() => { const a = groovebox, p = a.project; a.ui.instId = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'kit')); a.goView('pads'); a.dirty(); }"); time.sleep(0.2)
    pads = page.evaluate("() => [...document.querySelectorAll('.zone[data-pad]')].slice(0, 2).map((z) => { const r = z.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })")
    page.evaluate("() => { const a = groovebox, orig = a.hitPad; a.padCount = 0; a.hitPad = (...x) => { a.padCount++; return orig.apply(a, x); }; a.hitPadOrig = orig; }")
    if len(pads) == 2: gesture(pads)
    padsOk = len(pads) == 2 and bpm() == 166 and page.evaluate("() => groovebox.padCount") == 4
    page.evaluate("() => { const a = groovebox; a.hitPad = a.hitPadOrig; delete a.hitPadOrig; delete a.padCount; a.go('song'); }")
    add(res, 'App', 'Undo-Geste: zwei Finger, zweimal schnell getippt', undone and one and slow and single and zone and padsOk,
        f'Doppeltipp mit zwei Fingern macht rückgängig: {undone}; ein Tipp: nichts {one}; zu langsam: nichts {slow}; ein Finger: nichts {single}; erster Finger auf FX-Slot: Slot und Schritt davor zurück {zone}; auf den Pads: vier Schläge, kein Undo {padsOk}')

    # redo: menu/app, three-finger double tap, keyboard; a new edit ends the redo chain
    rd = page.evaluate("""() => { const a = groovebox, p = a.project; a.go('song');
      a.snapshot(); p.bpm = 171; a.undo(); const back = p.bpm !== 171; a.redo(); const again = p.bpm === 171;
      a.undo(); a.snapshot(); p.bpm = 150; const ended = a.redoCount() === 0;
      // a value that moves by itself while the song plays (recorded motion writes effect values) is no edit: redo stays
      a.snapshot(); p.bpm = 160; a.undo(); p.swing = (p.swing + 1) % 100; const motionKeeps = a.redoCount() === 1; a.redo(); const motionRedo = p.bpm === 160;
      return { back, again, ended, motionKeeps, motionRedo }; }""")
    three = [mid[0], mid[1], {'x': box[0] + box[2] * 0.5, 'y': box[1] + box[3] * 0.3}]
    page.evaluate("() => { const a = groovebox; a.snapshot(); a.project.bpm = 172; a.undo(); a.ui.msg = null; }")
    gesture(three); g3 = bpm() == 172 and 'REDONE' in page.evaluate("() => groovebox.ui.msg?.text ?? ''")
    page.keyboard.press('Control+z'); kz = bpm() != 172
    page.keyboard.press('Control+y'); ky = bpm() == 172
    page.keyboard.press('Control+z'); page.keyboard.press('Control+Shift+z'); ksz = bpm() == 172
    add(res, 'App', 'Redo: Menü, drei Finger doppelt, Strg+Z/Strg+Y/Strg+Shift+Z; neue Änderung beendet Redo, Bewegung beim Abspielen nicht', all(rd.values()) and g3 and kz and ky and ksz,
        f'{rd}, drei Finger {g3}, Strg+Z {kz}, Strg+Y {ky}, Strg+Shift+Z {ksz}')
    quiet_console(res, 'Uhr', errors)
    ctx.close()
    return res


def tour_checks(browser, base):
    """The tour of the first visit, played through once (it is slow on purpose: people read it)."""
    res = []
    ctx, page, errors, cdp, centre, press, chord, st = phone(browser, base)
    # TOUR: 14 bubbles along one through-running track of a demo song, text in short lines with bold key words, the
    # bubble one size all the way and clear of the window's edges. The first one asks for PLAY. Each: read (what it
    # talks about is lit, the text types itself, nothing reaches the app), then your turn (keys lit with a hand, YOUR
    # TURN; only the one input, once; for SHIFT + arrows a small hand on the map slides that way). Your SHIFT + arrow
    # goes straight on to the bubble about the new page. Other tasks: a quiet check and chime where it is not plain
    # to see (none for PLAY), then NEXT opens and fills up, after 10 s it goes on by itself; NEXT or a tap in the dark
    # goes on sooner. The lights follow the cursor at once and leave a page at once. Undo with two fingers anywhere
    # (the whole screen lit), delete by the gap, the instrument lit before its page. A last page with the key sentence
    # in a block, one button; from PROJECT the song comes back
    tour = page.evaluate("""async () => { const a = groovebox, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const at = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); };
      const ptr = (el, type, id) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: 'touch' }));
      const tap = (el, id = 77) => { ptr(el, 'pointerdown', id); ptr(el, 'pointerup', id); window.dispatchEvent(new PointerEvent('pointerup', { pointerId: id })); };
      const key = (code, type, more = {}) => document.body.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, ...more }));
      const press = (code, more) => { key(code, 'keydown', more); key(code, 'keyup', more); };
      const shiftRight = () => { key('ShiftLeft', 'keydown'); press('ArrowRight'); key('ShiftLeft', 'keyup'); };
      // two or three fingers tapped twice on the tour (pointerdown on it, release on the window)
      let fid = 500;
      const fingers = (n) => { const hit = document.querySelector('.tour-hit'); for (let k = 0; k < 2; k++) { const ids = Array.from({ length: n }, () => fid++);
        ids.forEach((id) => ptr(hit, 'pointerdown', id)); ids.forEach((id) => ptr(hit, 'pointerup', id)); } };
      const btn = () => document.querySelector('[data-tour="next"]');
      const waiting = () => btn().classList.contains('is-waiting');
      const count = () => document.querySelector('.tour-count')?.textContent;
      const typing = () => document.querySelector('.tour-bubble').classList.contains('is-typing');
      const hands = () => document.querySelectorAll('.tour-hand').length;
      const cap = () => document.querySelector('.tour-cap').hidden ? '' : document.querySelector('.tour-cap').textContent;
      const capKind = () => document.querySelector('.tour-cap').dataset.kind;
      const text = () => document.querySelector('.tour-text .tour-sr')?.textContent ?? '';
      const typed = async () => { for (let k = 0; k < 120 && typing(); k++) await wait(100); await wait(200); };
      const turn = async () => { for (let k = 0; k < 200 && t.phase() === 'look'; k++) { if (typing()) tap(document.querySelector('.tour-text')); await wait(60); } await wait(300); };
      const opened = async () => { for (let k = 0; k < 50 && waiting(); k++) await wait(100); };
      const next = async () => { await typed(); await opened(); tap(btn()); await wait(400); };
      // a tap in the dark: below the screen's middle, where no light is
      const dark = () => { const hit = document.querySelector('.tour-hit'); const r = document.querySelector('.window').getBoundingClientRect();
        const el = document.elementFromPoint(4, innerHeight - 4); tap(el && el.closest('.tour') && !el.closest('.tour-bubble') ? el : hit); };
      const reach = async (n) => { for (let k = 0; k < 40 && count() !== `${n}/14`; k++) await wait(100); await wait(650); return count() === `${n}/14`; }; // the bubble may glide for half a second
      const tones = []; const start0 = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...x) { if (this.type === 'sine' && this.frequency.value > 1000) tones.push(Math.round(this.frequency.value)); return start0.apply(this, x); };
      const { tourTrack } = await import('./js/ui/tour.js');
      const R = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
      const bub = () => R(document.querySelector('.tour-bubble')).slice(0, 2).join(); // where it stands (its height follows the text)
      const unionOf = (els) => [...els].map(R).reduce((u, r) => [Math.min(u[0], r[0]), Math.min(u[1], r[1]), Math.max(u[2], r[2]), Math.max(u[3], r[3])]);
      const meet = (x, y) => x[0] < y[2] && y[0] < x[2] && x[1] < y[3] && y[1] < x[3];
      const rings = () => [...document.querySelectorAll('.tour-ring')].map(R);
      const litEl = (el) => { const r0 = R(el); return rings().some((r) => meet(r, r0)); };
      const lit = (sel) => litEl(document.querySelector(sel));
      const line = (y) => document.querySelectorAll('#screen .ln')[y];
      const off = [], words = [], pages = [], sizes = new Set();
      // the small hand on the map: under this page's letter, sliding towards the next one (right or up)
      const mapHand = (dir) => { const h = document.querySelector('.tour-maphand'), here = document.querySelector('#screen .s-m.s-i');
        if (!h || h.hidden || !here) return false; const r = here.getBoundingClientRect(), x = parseFloat(h.style.getPropertyValue('--dx')), y = parseFloat(h.style.getPropertyValue('--dy'));
        return Math.abs(parseFloat(h.style.top) - r.bottom) < 3 && (dir === 'right' ? x > 4 && Math.abs(y) < 3 : y < -4 && Math.abs(x) < 10); };
      const look = () => { pages.push(a.ui.screen); { const b = document.querySelector('.tour-bubble').getBoundingClientRect(); sizes.add(`${Math.round(b.width)}x${Math.round(b.height)}`); } for (const el of document.querySelectorAll('.tour-bubble, .tour-hand')) { const r = el.getBoundingClientRect(), m = el.matches('.tour-bubble') ? 19 : 0;
        if (r.left < m || r.top < m || r.right > innerWidth - m || r.bottom > innerHeight - m) off.push(`${count()} ${el.className} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
        words.push(text().split(' ').length); };
      // on a demo song (as from PROJECT: the fixture comes back afterwards)
      a.engine.unlock(); a.player.stop(); a.go('song'); a.ui.song.row = 0; a.dirty(); await wait(300);
      const fixture = JSON.stringify(a.project.song);
      const t = a.startTour(true); await wait(400);
      const notes = [];
      // 1 straight in: all dark but the song, the text types; while you read PLAY does nothing; a tap shows the text;
      // then PLAY lights up with a hand; it waits for you; a tap in the dark is no NEXT yet; your PLAY: no check line,
      // no chime (you hear it), NEXT opens, nothing moves on by itself; two fingers in the dark are no NEXT; a tap in the dark goes on
      look(); notes.push(document.querySelector('.tour-dim path').getAttribute('d').split('M').length - 1 === 2 ? 'only the song lit' : 'holes');
      notes.push(typing() && count() === '1/14' ? 'types' : 'no typing');
      press('Space'); await wait(100); notes.push(!a.player.playing && !lit('[data-key="start"]') ? 'read first' : 'plays too early');
      tap(btn()); await wait(150); notes.push(!typing() && document.querySelectorAll('.tour-ch:not(.on)').length === 0 ? 'tap shows all' : 'tap lost');
      notes.push(document.querySelectorAll('.tour-text br').length >= 2 && document.querySelectorAll('.tour-text .tour-b').length >= 4 ? 'short lines, bold words' : 'one block');
      await turn();
      notes.push(lit('[data-key="start"]') && !at('[data-key="start"]').closest('.tour') && hands() === 1 && cap() === 'YOUR TURN: PRESS PLAY' && litEl(line(5)) ? 'then PLAY, song lit' : `PLAY ${hands()} ${cap()}`);
      dark(); await wait(2500); notes.push(!a.player.playing && waiting() && count() === '1/14' ? 'waits for PLAY' : 'plays by itself');
      tones.length = 0; tap(at('[data-key="start"]').closest('[data-key]')); await wait(150); press('Space'); await wait(400); notes.push(a.player.playing ? 'you start it' : 'silent');
      notes.push(t.phase() === 'done' && cap() === '' && !tones.length ? 'no check for PLAY' : `${t.phase()} ${cap()} ${tones.join(' ')}`);
      await opened(); fingers(2); await wait(300); notes.push(count() === '1/14' && !waiting() && btn().classList.contains('is-filling') ? 'NEXT open and filling, fingers no NEXT' : `${count()} ${waiting()}`);
      dark(); notes.push(await reach(2) ? 'a tap in the dark goes on' : `still ${count()}`);
      // 2 cursor: ↓ waits for the text; YOUR TURN with a key picture and a hand; other arrows do nothing; ↓ (touch) once,
      // the light on the new cell at once, a quiet check with the chime
      look(); const tt = tourTrack(a.project);
      { const row = a.ui.song.row; press('ArrowDown'); await wait(100); notes.push(a.ui.song.row === row ? 'waits for the text' : 'too early'); }
      await turn();
      notes.push(cap().startsWith('YOUR TURN') && document.querySelector('.tour-cap .tour-key svg') && hands() === 1 && waiting() ? 'your turn, key, hand' : `turn ${cap()} ${hands()}`);
      notes.push(tt >= 0 && a.ui.song.col === tt ? 'tour track' : `col ${a.ui.song.col} / ${tt}`);
      notes.push(document.querySelectorAll('.tour-m-holes rect[rx="12"]').length ? 'soft round lights' : 'sharp lights');
      { const map = unionOf(document.querySelectorAll('#screen .s-m')), b = document.querySelector('.tour-bubble').getBoundingClientRect();
        notes.push(!meet(map, [b.left, b.top, b.right, b.bottom]) ? 'map free' : 'map covered'); }
      { const row = a.ui.song.row; press('ArrowUp'); press('ArrowLeft'); shiftRight();
        notes.push(a.ui.song.row === row && a.ui.screen === 'song' ? 'others blocked' : 'others leak'); tones.length = 0;
        const down = at('.dpad [data-key="down"]').closest('[data-key]'); tap(down); tap(down); await wait(200);
        const y = 3 + a.ui.song.row - (a.ui.song.top ?? 0), cell = R(line(y));
        notes.push(a.ui.song.row === row + 1 ? 'one row down' : `row ${a.ui.song.row - row}`);
        notes.push(rings().some((r) => r[1] < cell[3] && r[3] > cell[1] && r[3] - r[1] < 40) && !rings().some((r) => r[3] <= cell[1] + 2 && r[3] - r[1] < 40) ? 'the light follows at once' : `rings ${rings().join(' ')} cell ${cell}`);
        await wait(300); notes.push(cap().includes('ONE ROW DOWN') && capKind() === 'done' && hands() === 0 && tones.join(' ') === '1319 1760' ? 'quiet check, chime' : `${cap()} ${tones.join(' ')}`);
        // NEXT fills up and goes on by itself after 10 s
        await wait(400); const filling = btn().classList.contains('is-filling');
        await wait(8000); const still = count() === '2/14';
        notes.push(filling && still && await reach(3) ? 'NEXT fills, goes on by itself' : `filling ${filling} still ${still} at ${count()}`); }
      // 3 SHIFT + →: nothing shows itself, the page stays; the map and the cell are lit, a hand on SHIFT and on →, the small hand
      // on the map slides to C; your SHIFT + → (touch, twice in a hurry) opens the chain once, the song's light goes at once
      look(); await turn(); await wait(1500);
      notes.push(a.ui.screen === 'song' && hands() === 2 && mapHand('right') ? 'two hands, a hand on the map' : `at ${a.ui.screen} ${hands()} ${mapHand('right')}`);
      notes.push(litEl(document.querySelector('#screen .s-m')) && litEl(line(3 + a.ui.song.row - a.ui.song.top)) ? 'map and cell lit' : 'map or cell dark');
      { const cell = R(line(3 + a.ui.song.row - a.ui.song.top)), shift = at('[data-key="select"]').closest('[data-key]'), right = at('.dpad [data-key="right"]').closest('[data-key]');
        ptr(shift, 'pointerdown', 11); tap(right, 12); tap(right, 13); ptr(shift, 'pointerup', 11); window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11 })); await wait(150);
        notes.push(a.ui.screen === 'chain' && count() === '4/14' && t.phase() === 'look' ? 'into chain once, straight on' : `at ${a.ui.screen} ${count()} ${t.phase()}`);
        notes.push(!rings().some((r) => meet(r, [cell[0] + 30, cell[1], cell[2], cell[3]]) && r[3] - r[1] < 40) ? 'old light gone at once' : `rings ${rings().join(' ')}`); }
      await reach(4);
      // 4 chain: the playhead in view; SHIFT + ← does nothing, SHIFT + → twice opens the phrase once
      look(); notes.push(document.querySelector('#screen').innerText.split('\\n').slice(3, 19).some((l) => l.includes('▶')) && text().startsWith('NOW IN THE CHAIN') ? 'playhead in chain, says so' : 'no playhead');
      await turn(); notes.push(mapHand('right') ? 'map hand to P' : 'no map hand'); key('ShiftLeft', 'keydown'); press('ArrowLeft'); press('ArrowRight'); press('ArrowRight'); key('ShiftLeft', 'keyup'); await wait(400);
      notes.push(a.ui.screen === 'phrase' && count() === '5/14' ? 'into phrase once, straight on' : `at ${a.ui.screen} ${count()}`); await reach(5);
      // 5 phrase: it plays; ↓ and OPTION do nothing, EDIT (twice) writes one note
      look(); const pid = a.ui.phraseId, before = JSON.stringify(a.project.phrases[pid]);
      notes.push(a.ui.play?.phrases?.[a.ui.track] === pid ? 'phrase plays' : 'phrase silent');
      const places = [bub()];
      await turn(); press('ArrowDown'); press('KeyZ');
      notes.push(a.ui.screen === 'phrase' && JSON.stringify(a.project.phrases[pid]) === before ? 'edit blocked' : 'edit leak');
      notes.push(lit('[data-key="a"]') && litEl(line(3 + a.ui.phrase.row)) ? 'EDIT and step lit' : 'step dark');
      press('KeyX'); press('KeyX'); await wait(500);
      const row = a.ui.phrase.row, n0 = a.project.phrases[pid][row].n; places.push(bub()); await next(); await reach(6);
      // 6 EDIT alone does nothing, EDIT + ↑ twice: one octave
      look(); await turn(); press('KeyX'); key('KeyX', 'keydown'); press('ArrowUp'); press('ArrowUp'); key('KeyX', 'keyup'); await wait(500);
      notes.push(n0 !== null && a.project.phrases[pid][row].n === n0 + 12 ? 'written, an octave up' : `n ${n0} ${a.project.phrases[pid][row].n}`); places.push(bub()); await next(); await reach(7);
      // 7 undo: fingertips show it; Ctrl+Y and three fingers do nothing, two fingers tapped twice take the octave back
      look(); await turn();
      { const tips = [...document.querySelectorAll('.tour-tap')], scr = R(document.querySelector('.window'));
        notes.push(tips.length === 2 && !document.querySelector('.tour-taps').hidden && tips[0].offsetWidth >= 40 && rings().some((r) => r[0] <= scr[0] + 8 && r[2] >= scr[2] - 8 && r[3] - r[1] > (scr[3] - scr[1]) * 0.8) && cap().includes('ANYWHERE')
          ? 'big fingertips, the whole screen lit, anywhere' : `${tips.length} tips ${tips[0]?.offsetWidth} ${cap()}`); }
      press('KeyY', { ctrlKey: true }); fingers(3); await wait(200);
      notes.push(a.project.phrases[pid][row].n === n0 + 12 ? 'wrong gesture nothing' : 'wrong gesture acts');
      fingers(2); await wait(500); notes.push(a.project.phrases[pid][row].n === n0 ? 'undo, two fingers' : `n ${a.project.phrases[pid][row].n}`); places.push(bub()); await next(); await reach(8);
      // 8 the gap between OPTION and EDIT, all of it lit: deletes
      look(); await turn();
      { const gap = R(document.querySelector('[data-chord] .k-hit'));
        notes.push(cap().includes('GAP') && rings().some((r) => r[0] <= gap[0] && r[1] <= gap[1] && r[2] >= gap[2] && r[3] >= gap[3]) ? 'gap lit' : `gap ${gap} ${rings().join(' ')}`); }
      key('KeyZ', 'keydown'); key('KeyX', 'keydown'); key('KeyX', 'keyup'); key('KeyZ', 'keyup'); await wait(500);
      notes.push(a.project.phrases[pid][row].n === null && cap().includes('DELETED') ? 'deleted' : `n ${a.project.phrases[pid][row].n}`); places.push(bub());
      notes.push(new Set(places).size === 1 ? 'edit bubbles stay' : `bubble moves ${places.join(' / ')}`); await next(); await reach(9);
      // 9 into the instrument (the phrase is back as it was): the cursor on the first note's instrument, it and its name lit
      look(); notes.push(JSON.stringify(a.project.phrases[pid]) === before ? 'phrase back' : 'phrase changed');
      { const y = 3 + a.ui.phrase.row, cellX = R(line(y)), cw = (cellX[2] - cellX[0]) / 44, icell = [cellX[0] + 10 * cw + 2, cellX[1] + 2, cellX[0] + 12 * cw - 2, cellX[3] - 2];
        notes.push(a.ui.phrase.col === 2 && rings().some((r) => meet(r, icell) && r[2] - r[0] < 60) && litEl(line(1)) ? 'instrument lit' : `col ${a.ui.phrase.col} rings ${rings().join(' ')}`); }
      await turn(); shiftRight(); await wait(400);
      notes.push(a.ui.screen === 'inst' && count() === '10/14' ? 'into the instrument, straight on' : `at ${a.ui.screen} ${count()}`); await reach(10);
      // 10 the piano with hands, live; NEXT is open without playing; 11 REC dark for taps
      look(); await turn(); await wait(800); notes.push(!at('[data-note]').closest('.tour') && hands() >= 2 && !waiting() && !btn().classList.contains('is-filling') ? 'piano live, NEXT open, no fill' : `piano ${hands()} ${waiting()}`); await next(); await reach(11);
      look(); notes.push(at('[data-rec]').closest('.tour') ? 'REC covered' : 'REC open'); await next(); await reach(12);
      // 12 back on SONG: SHIFT + ↑ opens the project (the small hand on the map slides up to P), straight on; 13 the project: read only, NEXT does not fill
      look(); await turn(); notes.push(mapHand('up') ? 'map hand up' : 'no map hand up'); key('ShiftLeft', 'keydown'); press('ArrowUp'); key('ShiftLeft', 'keyup'); await wait(400);
      notes.push(a.ui.screen === 'project' && count() === '13/14' ? 'into the project, straight on' : `at ${a.ui.screen} ${count()}`); await reach(13);
      look(); await typed(); await wait(300);
      notes.push(a.ui.screen === 'project' && t.phase() === 'read' && !waiting() && !btn().classList.contains('is-filling') && text().startsWith('THE PROJECT') ? 'the project, read only' : `${t.phase()} ${text()}`); await next(); await reach(14);
      // 14 the last page: on SONG, ? lit, the key sentence in a block, one button
      look(); await typed(); notes.push(a.ui.screen === 'song' && lit('[data-help]') && document.querySelector('[data-tour="skip"]').hidden && document.querySelector('.tour-label').textContent === "LET'S GO" ? 'last page, one button' : 'no last page');
      { const f = document.querySelector('.tour-text .tour-fact'); notes.push(f && f.querySelectorAll('br').length === 2 && f.querySelectorAll('.tour-b').length >= 20 && getComputedStyle(f).display === 'block' ? 'the key sentence stands out' : `fact ${f?.textContent}`); }
      await next();
      const closed = !document.querySelector('.tour') && a.ui.screen === 'song' && JSON.stringify(a.project.song) === fixture;
      a.player.stop(); OscillatorNode.prototype.start = start0;
      // from PROJECT: a demo for the tour, then the song, the page and the undo come back
      a.project.name = 'MY SONG'; a.snapshot(); const undo = a.undoCount();
      a.go('learn'); a.pick('TOUR'); a.dirty(); a.press(); await wait(200);
      const demo = a.project.name;
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
      const back = { name: a.project.name, screen: a.ui.screen, undo: a.undoCount() === undo, tour: !!document.querySelector('.tour') };
      a.player.stop();
      return { pages: pages.join(' '), notes: notes.join(', '), off, words: words.reduce((x, y) => x + y, 0), sizes: [...sizes], closed, demo, back }; }""")
    want_pages = 'song song song chain phrase phrase phrase phrase phrase inst inst song project song'
    want_notes = ('only the song lit, types, read first, tap shows all, short lines, bold words, then PLAY, song lit, waits for PLAY, you start it, no check for PLAY, '
                  'NEXT open and filling, fingers no NEXT, a tap in the dark goes on, waits for the text, your turn, key, hand, tour track, soft round lights, map free, '
                  'others blocked, one row down, the light follows at once, quiet check, chime, NEXT fills, goes on by itself, two hands, a hand on the map, map and cell lit, '
                  'into chain once, straight on, old light gone at once, playhead in chain, says so, map hand to P, into phrase once, straight on, phrase plays, edit blocked, '
                  'EDIT and step lit, written, an octave up, big fingertips, the whole screen lit, anywhere, wrong gesture nothing, undo, two fingers, gap lit, deleted, edit bubbles stay, '
                  'phrase back, instrument lit, into the instrument, straight on, piano live, NEXT open, no fill, REC covered, map hand up, into the project, straight on, '
                  'the project, read only, last page, one button, the key sentence stands out')
    demo_names = ['DUSTY CRATES', 'VELVET HOUR', 'ROLLING SOUL', 'NIGHT BUS']
    add(res, 'App', 'Tour: 14 Blasen in einer Größe, beginnt mit PLAY, nach SHIFT+Pfeil sofort weiter, NEXT füllt sich in 10 s, Hand auf der Karte, Undo überall, Kernsatz hervorgehoben',
        tour['pages'] == want_pages and tour['notes'] == want_notes and not tour['off'] and tour['closed'] and len(tour['sizes']) == 1
        and tour['demo'] in demo_names and tour['back'] == {'name': 'MY SONG', 'screen': 'learn', 'undo': True, 'tour': False} and tour['words'] <= 320, str(tour))
    # the first visit (the tour starts by itself) asks first: YES / NO, nothing else answers it (a tap in the dark,
    # PLAY); YES shows bubble 1 as usual; NO ends the tour; from PROJECT it starts without the question
    ask = page.evaluate("""async () => { const a = groovebox, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const tap = (el) => { for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, isPrimary: true })); };
      const txt = () => document.querySelector('.tour-text .tour-sr')?.textContent ?? '', count = () => document.querySelector('.tour-count')?.textContent;
      const skip = () => document.querySelector('[data-tour="skip"]'), yes = () => document.querySelector('[data-tour="next"]');
      a.player.stop(); a.go('song'); a.dirty(); await wait(200);
      const song = JSON.stringify(a.project.song);
      a.startTour(false); await wait(400);
      tap(document.querySelector('.tour-bubble')); await wait(350); // a tap shows the whole question
      const q = { text: txt(), count: count(), no: skip().textContent, noShown: !skip().hidden, yes: document.querySelector('.tour-label').textContent };
      tap(document.querySelector('.tour-hit')); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true })); await wait(300);
      const still = txt() === q.text && count() === '' && !a.player.playing;
      tap(yes()); await wait(300);
      const started = count() === '1/14' && skip().textContent === 'SKIP' && txt() !== q.text;
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(250);
      a.startTour(false); await wait(400); tap(document.querySelector('.tour-bubble')); await wait(350);
      tap(skip()); await wait(250);
      const ended = !document.querySelector('.tour');
      a.startTour(true); await wait(400);
      const direct = count() === '1/14' && skip().textContent === 'SKIP';
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(250);
      a.player.stop();
      return { ...q, still, started, ended, direct, song: JSON.stringify(a.project.song) === song, gone: !document.querySelector('.tour') }; }""")
    add(res, 'App', 'Tour beim ersten Besuch: fragt zuerst (YES/NO), nur die zwei Knöpfe antworten; aus PROJECT ohne Frage',
        ask['text'] == 'WELCOME! WANT A QUICK TOUR? ABOUT 2 MINUTES.' and ask['count'] == '' and ask['no'] == 'NO' and ask['noShown'] and ask['yes'] == 'YES'
        and ask['still'] and ask['started'] and ask['ended'] and ask['direct'] and ask['song'] and ask['gone'], str(ask))
    quiet_console(res, 'Tour', errors)
    ctx.close()
    return res


def app_more_checks(browser, base):
    """The app on a phone, second part: held keys, undo, export, editors, the drum picture."""
    res = []
    ctx, page, errors, cdp, centre, press, chord, st = phone(browser, base)
    # the cursor shows the keys held: SHIFT tiny arrows beside it (and beside this page's letter on the map), EDIT the
    # accent colour, OPTION a dashed frame; held a moment, the hint line at the bottom says what that key does on the
    # page (a quick tap leaves it); a key tapped alone shows the same for a moment (data-tap, a state, no fade), a key that
    # took part in a combo does not (inputs held back by a gate)
    mods = page.evaluate("""async () => { const a = groovebox, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const key = (code, type) => document.body.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
      a.player.stop(); a.go('song'); a.ui.song.row = 0; a.ui.song.col = 0; a.dirty(); await wait(150);
      a.setInputGate(() => false);
      const scr = document.getElementById('screen');
      const look = () => { const c = scr.querySelector('.s-c'), cs = c ? getComputedStyle(c) : null;
        const here = scr.querySelector('.s-m.s-i');
        return { mods: scr.dataset.mods ?? '', tap: scr.dataset.tap ?? '', before: c ? getComputedStyle(c, '::before').borderRightWidth : '', after: c ? getComputedStyle(c, '::after').borderLeftWidth : '',
          outline: cs?.outlineStyle, bg: cs?.backgroundColor, map: here ? `${getComputedStyle(here, '::before').borderRightWidth} ${getComputedStyle(here, '::after').borderLeftWidth}` : '',
          line: scr.querySelectorAll('.ln')[20].textContent.trim(), arrows: [...scr.querySelectorAll('svg.gfx.arrow')].filter((v) => v.style.top.startsWith('calc(20 ')).length }; };
      const out = { cursors: scr.querySelectorAll('.s-c').length, none: look() };
      key('ShiftLeft', 'keydown'); await wait(400); out.shift = look(); key('ShiftLeft', 'keyup'); await wait(30); out.shiftTap = look().tap; await wait(80); out.shiftGone = look().line;
      key('KeyX', 'keydown'); await wait(50); out.edit = look(); key('KeyX', 'keyup'); await wait(30); out.editTap = look().tap;
      key('KeyZ', 'keydown'); await wait(50); out.opt = look(); key('KeyZ', 'keyup'); await wait(30); out.optTap = look().tap;
      key('KeyZ', 'keydown'); await wait(400); out.optHeld = look().line; key('KeyZ', 'keyup'); await wait(80);
      key('KeyX', 'keydown'); await wait(400); out.editHeld = look().line; key('KeyX', 'keyup'); await wait(80);
      await wait(450); out.later = look().tap;
      key('ShiftLeft', 'keydown'); key('KeyX', 'keydown'); await wait(50); out.both = look().mods; key('KeyX', 'keyup'); key('ShiftLeft', 'keyup'); await wait(30); out.comboTap = look().tap;
      a.setInputGate(null); a.dirty(); await wait(100);
      return out; }""")
    mo = mods
    add(res, 'Bedienung', 'Kursor zeigt gehaltene Tasten: SHIFT kleine Pfeile (auch am Buchstaben auf der Karte), EDIT Akzentfarbe, OPTION gestrichelt; gehalten zeigt die Hinweiszeile, was die Taste auf der Seite tut (kurz getippt nicht); allein getippt kurz derselbe Zustand',
        mo['cursors'] == 1 and mo['none']['mods'] == '' and mo['none']['before'] == '0px'
        and mo['shift']['mods'] == 'select' and mo['shift']['before'] == '3px' and mo['shift']['after'] == '3px' and mo['shiftTap'] == 'select'
        and mo['shift']['map'] == '3px 3px' and mo['none']['map'] == '0px 0px'
        and mo['shift']['line'].startswith('SHIFT+') and 'PROJECT' in mo['shift']['line'] and 'CHAIN' not in mo['shift']['line'] and mo['shift']['arrows'] >= 2
        and '→' not in mo['shift']['line'] and mo['shiftGone'] == mo['none']['line']
        and mo['edit']['line'] == mo['none']['line'] and mo['opt']['line'] == mo['none']['line']
        and mo['optHeld'].startswith('OPT+') and '16 ROWS' in mo['optHeld'] and mo['editHeld'].startswith('EDIT+') and 'SHIFT' not in mo['editHeld']
        and mo['edit']['mods'] == 'a' and mo['edit']['bg'] != mo['none']['bg'] and mo['editTap'] == 'a'
        and mo['opt']['mods'] == 'b' and mo['opt']['outline'] == 'dashed' and mo['optTap'] == 'b'
        and mo['later'] == '' and mo['both'] == 'select a' and mo['comboTap'] == '', str(mods))

    # nothing collides on the bottom line: every page (no key held, SHIFT, EDIT, OPTION held) and every level of
    # the menu and help, every manual page; two writes on line 20 that overlap, or text past column 43, count
    bottom = page.evaluate("""async () => { const a = groovebox;
      const { Grid } = await import('./js/ui/grid.js'); const { setHintMods } = await import('./js/ui/panel.js');
      const { SCREENS } = await import('./js/screens/index.js'); const { renderMenu, manualPages } = await import('./js/screens/menu.js');
      const { MANUAL } = await import('./js/screens/manual.js');
      const put = Grid.prototype.put; let writes = [];
      Grid.prototype.put = function (x, y, text, cls) { if (y === 20 && String(text).trim()) writes.push([x, x + [...String(text)].length, String(text)]); return put.call(this, x, y, text, cls); };
      const bad = [], seen = []; let pages = 0;
      const check = (name, draw) => { writes = []; try { draw(); } catch (e) { return; } pages++;
        const w = [...writes].sort((p, q) => p[0] - q[0]);
        for (let i = 0; i < w.length; i++) { if (w[i][1] > 43) bad.push(`${name}: past 43 ${w[i][2]}`); if (i && w[i][0] < w[i - 1][1]) bad.push(`${name}: ${w[i - 1][2]} / ${w[i][2]}`); } };
      const keep = { screen: a.ui.screen, menu: { ...a.ui.menu } };
      try {
        for (const [id, scr] of Object.entries(SCREENS)) {
          a.ui.screen = id;
          for (const held of [[], ['select'], ['a'], ['b']]) { setHintMods(a, held); check(`${id} ${held}`, () => scr.render(a)); }
        }
        setHintMods(a, []); a.ui.screen = 'song';
        const m = a.ui.menu; m.open = true;
        for (const [level, via] of [['map', 'menu'], ['keys', 'menu'], ['help', 'help'], ['more', 'help'], ['manual', 'help']]) { m.level = level; m.via = via; check(`menu ${level}`, () => renderMenu(a, SCREENS.song, 'song')); }
        m.level = 'manpage'; m.via = 'help';
        MANUAL.forEach((c, i) => manualPages(i).forEach((p, k) => { m.mcat = i; m.mpage = k; check(`manual ${c.title} ${k + 1}`, () => renderMenu(a, SCREENS.song, 'song')); }));
      } finally { Grid.prototype.put = put; setHintMods(a, []); a.ui.screen = keep.screen; Object.assign(a.ui.menu, keep.menu); a.dirty(); }
      return { pages, bad }; }""")
    add(res, 'Bedienung', 'Unterste Zeile: nichts überlappt (alle Seiten ohne und mit gehaltener Taste, Menü, Hilfe, jede Handbuchseite)',
        bottom['pages'] >= 120 and not bottom['bad'], f"{bottom['pages']} Bilder, {bottom['bad'][:6]}")
    # skip back: one recording slot, S blinks under I until visited, trim/save/delete on its page
    sk = page.evaluate("""async () => { const a = groovebox, S = a.engine.samples; a.engine.unlock(); a.go('song'); a.ui.song.row = 0; a.ui.perf = false;
      // Start from a known audible song after the edit, mute and tour checks.
      await a.loadProject('demo');
      const users0 = S.user().length;
      await new Promise((r) => setTimeout(r, 300)); a.player.start({ mode: 'song', row: 0 }); await new Promise((r) => setTimeout(r, 1800)); a.player.stop();
      const id = await a.skipBack(); const e = S.info(id); const secs = e && e.ch ? e.ch[0].length / e.sr : null;
      a.ui.instId = 2; a.go('inst'); a.dirty(); const seen = new Set();
      for (let k = 0; k < 6; k++) { await new Promise((r) => setTimeout(r, 160)); seen.add(document.querySelector('#screen').innerText.split('\\n')[13].slice(38, 40).trim()); }
      const blinks = seen.has('S') && seen.has('');
      return { id, secs, users0, blinks, isNew: a.ui.skipNew }; }""")
    page.evaluate("() => { const a = groovebox; a.ui.instId = 2; a.go('inst'); a.dirty(); }")
    chord('[data-key=select]', '[data-key=down]'); time.sleep(0.1)
    sk2 = page.evaluate("""async () => { const a = groovebox, S = a.engine.samples; const here = a.ui.screen, cleared = !a.ui.skipNew;
      const e = S.info('SKB'); if (!e?.ch) return { here, cleared, saved: null }; const len0 = e.ch[0].length; a.ui.skip.row = 0; a.screenInput({ type: 'edit', dir: 'up' }); a.ui.skip.row = 1; a.screenInput({ type: 'edit', dir: 'down' });
      a.ui.skip.row = 3; a.screenInput({ type: 'a' }); await new Promise((r) => setTimeout(r, 300)); const saved = a.ui.skip.saved; const se = saved ? S.info(saved) : null;
      const part = se && se.ch ? se.ch[0].length / len0 : null;
      await a.skipBack(); const users1 = S.user().length; const again = S.info('SKB') !== null;
      a.go('skip'); a.ui.skip.row = 4; a.screenInput({ type: 'a' }); a.screenInput({ type: 'a' }); await new Promise((r) => setTimeout(r, 200));
      return { here, cleared, saved, part, users1, again, gone: !S.hasSkip(), after: a.ui.screen }; }""")
    ok = (sk['id'] == 'SKB' and sk['secs'] and 1.0 < sk['secs'] < 20.5 and sk['blinks'] and sk['isNew'] and sk2['here'] == 'skip' and sk2['cleared']
          and sk2['saved'] and sk2['part'] and 0.85 < sk2['part'] < 0.92 and sk2['users1'] == sk['users0'] + 1 and sk2['again'] and sk2['gone'] and sk2['after'] == 'inst')
    add(res, 'App', 'Skip back: ein Slot, S blinkt unter I, Trimmen, SAVE, DELETE', ok, f'{sk} {sk2}')

    # keys never stay pressed: the deck is redrawn under a held finger, the finger lifts off the deck,
    # the browser cancels the touch, a pointer id comes back without its release
    stuck = page.evaluate("""async () => { const a = groovebox, deck = document.getElementById('deck');
      const fire = (el, type, id) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, bubbles: true, cancelable: true, pointerType: 'touch' }));
      const key = (k) => deck.querySelector(`[data-key="${k}"]`);
      const out = {};
      fire(key('select'), 'pointerdown', 31); a.toggleRehearsal(); a.toggleRehearsal();
      out.heldAfterRedraw = a.heldKeys().join(); out.shownAfterRedraw = key('select').classList.contains('is-down');
      fire(document.getElementById('screen'), 'pointerup', 31); out.afterUpOutside = a.heldKeys().join();
      fire(key('a'), 'pointerdown', 32); window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 32 })); out.afterCancel = a.heldKeys().join();
      fire(key('a'), 'pointerdown', 33); fire(key('b'), 'pointerdown', 33); out.reused = a.heldKeys().join(); fire(key('b'), 'pointerup', 33);
      out.end = a.heldKeys().join(); out.down = [...deck.querySelectorAll('.is-down')].length;
      out.touch = getComputedStyle(document.body).touchAction + '/' + getComputedStyle(document.documentElement).touchAction;
      return out; }""")
    ok = (stuck['heldAfterRedraw'] == 'select' and stuck['shownAfterRedraw'] and stuck['afterUpOutside'] == '' and stuck['afterCancel'] == ''
          and stuck['reused'] == 'b' and stuck['end'] == '' and stuck['down'] == 0 and stuck['touch'] == 'none/none')
    add(res, 'App', 'Tasten hängen nicht (Neuzeichnen, Loslassen daneben, Abbruch), kein Zoom', ok, str(stuck))

    # PROJECT: EDIT on NAME opens the name window; EDIT+DOWN reaches RANDOM, EDIT+DOWN+DOWN the keyboard
    nm = page.evaluate("""() => { const a = groovebox; a.go('project'); a.ui.project.row = 0; a.project.name = 'OLD SONG';
      const I = (ev) => a.screenInput(ev); I({ type: 'a' }); const open = !!a.ui.nameKb;
      I({ type: 'edit', dir: 'down' }); const f1 = a.ui.nameKb.focus; I({ type: 'a' }); const r1 = a.project.name; I({ type: 'a' }); const r2 = a.project.name;
      I({ type: 'edit', dir: 'down' }); const f2 = a.ui.nameKb.focus;
      for (let k = 0; k < 20; k++) I({ type: 'del' });
      I({ type: 'move', dir: 'down' }); I({ type: 'a' }); // Q (second keyboard row, first key)
      I({ type: 'move', dir: 'right' }); I({ type: 'a' }); // W
      a.dirty(); return { open, f1, r1, r2, f2, typed: a.project.name }; }""")
    time.sleep(0.1)
    nm['txt'] = page.evaluate("() => { const t = document.querySelector('#screen').innerText; return t.includes('RANDOM') && t.includes('Q W E R T Y'); }")
    page.keyboard.type('x1 ä'); page.keyboard.press('Backspace'); time.sleep(0.05)
    kb_name = page.evaluate("() => groovebox.project.name")
    page.keyboard.press('Enter'); time.sleep(0.05)
    nm2 = page.evaluate("() => ({ closed: !groovebox.ui.nameKb, name: groovebox.project.name, piano: groovebox.ui.rehearse })")
    ok = (nm['open'] and nm['f1'] == 1 and nm['r1'] != 'OLD SONG' and nm['r2'] != nm['r1'] and len(nm['r1']) <= 12 and nm['f2'] == 2
          and nm['typed'] == 'QW' and kb_name == 'QWX1' and nm2['closed'] and nm2['name'] == 'QWX1' and nm['txt'])
    add(res, 'App', 'PROJECT: Namensfenster mit RANDOM und Tastatur (Touch, Pfeile, PC-Tastatur)', ok, f"{nm} PC: {kb_name} {nm2}")

    # SONG: the cursor reaches every cell, empty ones too (arrows, jumps); SHIFT+→ on an empty cell opens nothing
    sl = page.evaluate("""() => { const a = groovebox, p = a.project; a.go('song'); a.ui.perf = false;
      const col = 1; let last = -1; for (let r = 0; r < 64; r++) if (p.song[r][col] !== null) last = r;
      a.ui.song.col = col; a.ui.song.row = Math.max(0, last); const I = (ev) => a.screenInput(ev);
      I({ type: 'move', dir: 'down' }); I({ type: 'move', dir: 'down' }); I({ type: 'move', dir: 'down' }); const three = a.ui.song.row;
      I({ type: 'opt', dir: 'down' }); I({ type: 'opt', dir: 'down' }); I({ type: 'opt', dir: 'down' }); I({ type: 'opt', dir: 'down' }); const bottom = a.ui.song.row;
      I({ type: 'move', dir: 'right' }); const right = a.ui.song.col; const empty = p.song[bottom][right] === null;
      a.goView('chain'); const stays = a.ui.screen;
      I({ type: 'opt', dir: 'up' }); I({ type: 'opt', dir: 'up' }); I({ type: 'opt', dir: 'up' }); I({ type: 'opt', dir: 'up' }); const top = a.ui.song.row;
      a.ui.song.row = 0; a.ui.song.col = 0;
      return { last, three, bottom, right, empty, stays, top }; }""")
    ok = sl['last'] >= 0 and sl['three'] == sl['last'] + 3 and sl['bottom'] == 63 and sl['right'] == 2 and sl['empty'] and sl['stays'] == 'song' and sl['top'] == 0
    add(res, 'App', 'SONG: Cursor erreicht jedes Feld, auch leere; SHIFT+→ auf leerem Feld öffnet nichts', ok, str(sl))

    # SELECT, COPY, PASTE, MOVE (SONG, CHAIN, PHRASE, TABLE): green selection, SHIFT+EDIT shows the copy in red
    # (with its values) before anything changes, arrows move it, EDIT places it (one undo), OPT cancels; OPT+arrows
    # moves a selection the same way; a note goes only into a note column; a quick second EDIT adds nothing
    cp = page.evaluate("""async () => { const a = groovebox, p = a.project, I = (ev) => a.input(ev), wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const cls = (k) => document.querySelectorAll('#screen .s-i.s-' + k).length;
      const out = {};
      // PHRASE: a test phrase
      a.player.stop(); a.ensurePhrase(0xE0); let ph = p.phrases[0xE0];
      ph.forEach((st) => { st.n = null; st.v = null; st.i = null; st.fx = [null, null, null]; });
      ph[0].n = 60; ph[0].v = 0x40; ph[0].i = 1; ph[1].n = 62; ph[1].fx[0] = { c: 'VOL', a: 0x20 };
      a.ui.phraseId = 0xE0; a.go('phrase'); a.ui.phrase.row = 0; a.ui.phrase.col = 0;
      I({ type: 'selToggle' }); I({ type: 'move', dir: 'down' }); I({ type: 'move', dir: 'right' }); a.dirty(); await wait(80);
      out.green = cls('g'); I({ type: 'b' });
      out.clip = a.ui.clip && `${a.ui.clip.cells.length}x${a.ui.clip.kinds.join(',')}`;
      const before = JSON.stringify(ph), undo0 = a.undoCount();
      a.ui.phrase.row = 8; a.ui.phrase.col = 4; // a command column: the notes go back to the note column
      I({ type: 'paste' }); a.dirty(); await wait(80);
      out.preview = { red: cls('r'), at: a.ui.place && [a.ui.place.r, a.ui.place.f], same: JSON.stringify(ph) === before, shows: document.querySelector('#screen').innerText.includes('EDIT PLACE') };
      I({ type: 'move', dir: 'down' }); I({ type: 'move', dir: 'right' }); I({ type: 'a' }); I({ type: 'aDouble' });
      out.placed = [ph[9].n, ph[9].v, ph[10].n, ph[10].v, ph[9].i];
      a.undo(); ph = p.phrases[0xE0]; out.undone = JSON.stringify(ph) === before;
      // move: the FX column of row 1 to FX3 of row 5 with OPT+arrows, cancel once, then place
      a.ui.phrase.row = 1; a.ui.phrase.col = 3; I({ type: 'selToggle' }); I({ type: 'opt', dir: 'down' }); I({ type: 'b' });
      out.cancel = !a.ui.place && JSON.stringify(ph) === before;
      a.ui.phrase.row = 1; a.ui.phrase.col = 3; I({ type: 'selToggle' });
      for (const d of ['down', 'down', 'down', 'down', 'right', 'right']) I({ type: 'opt', dir: d });
      out.moveAt = a.ui.place && [a.ui.place.r, a.ui.place.f]; I({ type: 'a' });
      out.moved = [ph[1].fx[0], ph[5].fx[2]?.c + ph[5].fx[2]?.a];
      a.undo(); ph = p.phrases[0xE0]; out.moveUndone = JSON.stringify(ph) === before;
      // SONG: two cells copied and pasted three rows down
      a.go('song'); const keep = JSON.stringify(p.song); p.song[40][0] = 0x10; p.song[40][1] = 0x11;
      a.ui.song.row = 40; a.ui.song.col = 0; I({ type: 'selToggle' }); I({ type: 'move', dir: 'right' }); I({ type: 'b' });
      a.ui.song.row = 43; a.ui.song.col = 5; I({ type: 'paste' }); a.dirty(); await wait(80);
      out.songHint = document.querySelector('#screen').innerText.includes('EDIT PLACE');
      I({ type: 'move', dir: 'right' }); I({ type: 'move', dir: 'right' }); I({ type: 'a' });
      out.song = [p.song[43][6], p.song[43][7], p.song[43][5]];
      p.song.splice(0, 64, ...JSON.parse(keep));
      // CHAIN and TABLE: copy one row, paste one row down
      const cid = p.song[0].find((v) => v !== null); a.ui.chainId = cid; a.go('chain'); const ch = p.chains[cid], chKeep = JSON.stringify(ch);
      a.ui.chain.row = 0; a.ui.chain.col = 0; I({ type: 'selToggle' }); I({ type: 'move', dir: 'right' }); I({ type: 'b' });
      a.ui.chain.row = 15; I({ type: 'paste' }); out.chainAt = a.ui.place?.r; I({ type: 'a' });
      out.chain = ch[15].p === ch[0].p && ch[15].t === ch[0].t; Object.assign(ch, JSON.parse(chKeep));
      a.go('phrase'); a.ui.phrase.row = 0; a.ui.phrase.col = 0; I({ type: 'paste' }); out.otherView = a.ui.msg?.text; I({ type: 'b' });
      // TABLE: N and V of row 0 to row 5, the commands stay
      const iid = Number(Object.keys(p.instruments)[0]); a.ui.instId = iid; a.go('table'); a.ui.table = { row: 0, col: 0 };
      const tKeep = JSON.stringify(p.instruments[iid]); a.screenInput({ type: 'move', dir: 'down' }); a.ui.table.row = 0;
      const { tableOf } = await import('./js/screens/table.js'); const tb = tableOf(p.instruments[iid], true);
      tb.rows[0].n = 3; tb.rows[0].v = 0x30; tb.rows[5].fx[0] = { c: 'VOL', a: 1 };
      I({ type: 'selToggle' }); I({ type: 'move', dir: 'right' }); I({ type: 'b' }); a.ui.table.row = 5; I({ type: 'paste' }); I({ type: 'a' });
      out.table = [tb.rows[5].n, tb.rows[5].v, tb.rows[5].fx[0]?.c];
      { const k = JSON.parse(tKeep), inst0 = p.instruments[iid]; if (!('table' in k)) delete inst0.table; Object.assign(inst0, k); }
      a.go('song'); a.ui.song.row = 0; a.ui.song.col = 0; a.ui.clip = null;
      return out; }""")
    ok = (cp['green'] >= 4 and cp['clip'] == '2xn,v' and cp['preview'] == {'red': 4, 'at': [8, 0], 'same': True, 'shows': True}
          and cp['placed'] == [60, 64, 62, None, None] and cp['undone'] and cp['cancel'] and cp['moveAt'] == [5, 5]
          and cp['moved'] == [None, 'VOL32'] and cp['moveUndone'] and cp['songHint'] and cp['song'] == [16, 17, None] and cp['chainAt'] == 15 and cp['chain']
          and cp['otherView'] == 'NOTHING COPIED HERE: SHIFT+OPT SELECTS' and cp['table'] == [3, 48, 'VOL'])
    add(res, 'App', 'Markieren grün, Einfügen mit roter Vorschau (Pfeile, EDIT setzt, OPT bricht ab), Verschieben mit OPT+Pfeilen, ein Undo', ok, str(cp))

    # TURING: a machine belongs to one instrument; PLAYS shows the machine of another one of the phrase.
    # A track of an older song may keep a machine of its own: then PLAYS is its receiver, which can be missing.
    tr = page.evaluate("""() => { const a = groovebox, p = a.project; a.player.stop(); a.ui.track = 2; a.ui.phraseId = 0x50; a.ensurePhrase(0x50);
      const ph = p.phrases[0x50]; ph.forEach((st) => { st.n = null; st.i = null; }); ph[0].n = 60; ph[0].i = 2; ph[4].n = 62; ph[4].i = 3;
      p.chains[0x50] = Array.from({ length: 16 }, () => ({ p: null, t: 0 })); p.chains[0x50][0] = { p: 0x50, t: 0 };
      a.ui.song.row = 0x30; p.song[0x30][2] = 0x50; p.turing.forEach((tm) => { tm.mode = 0; }); delete p.machines;
      a.go('turing'); a.ui.turing = { row: 2 }; a.dirty(); const looked = !p.machines; a.screenInput({ type: 'a' }); a.screenInput({ type: 'aUp', tap: true });
      const own = Object.keys(p.machines).join() + ':' + p.machines[2]?.mode; a.ui.turing.row = 7; a.screenInput({ type: 'edit', dir: 'right' });
      const shown = a.ui.turing.inst; a.ui.turing.row = 2; a.screenInput({ type: 'a' }); a.screenInput({ type: 'aUp', tap: true }); const two = Object.keys(p.machines).join();
      delete p.machines; Object.assign(p.turing[2], { mode: 1, recv: 2 }); a.ui.turing = { row: 7 }; a.screenInput({ type: 'edit', dir: 'right' }); const second = p.turing[2].recv;
      ph[4].i = 4; a.dirty(); return { looked, own, shown, two, second, none: !p.machines }; }""")
    time.sleep(0.1)
    tr_txt = page.evaluate("() => document.querySelector('#screen').innerText")
    ok = tr['looked'] and tr['own'] == '2:1' and tr['shown'] == 3 and tr['two'] == '2,3' and tr['second'] == 3 and tr['none'] and 'INST 03 MUTE' in tr_txt
    add(res, 'App', 'Turing: jedes Instrument hat seine Machine, alte Spur-Machine behält Empfänger und Stummschaltung', ok, f"{tr} {'MUTE angezeigt' if 'MUTE' in tr_txt else 'MUTE fehlt'}")
    page.evaluate("() => { const a = groovebox; Object.assign(a.project.turing[2], { mode: 0, recv: null }); a.project.song[0x30][2] = null; a.ui.song.row = 0; a.ui.turing = { row: 0 }; a.go('song'); }")

    # L and D show the drum kit the cursor highlighted last
    kits = page.evaluate("""async () => { const a = groovebox, p = a.project; const k1 = JSON.parse(JSON.stringify(Object.values(p.instruments).find((x) => x.type === 'kit')));
      p.instruments[0x40] = { ...JSON.parse(JSON.stringify(k1)), name: 'KITAAA' }; p.instruments[0x41] = { ...JSON.parse(JSON.stringify(k1)), name: 'KITBBB' };
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const title = () => (document.querySelector('#screen').innerText.split('\\n')[1].match(/KIT(AAA|BBB)/)?.[1] ?? '?')[0];
      const out = [];
      for (const id of [0x40, 0x41, 0x40]) { a.ui.instId = id; a.goView('inst'); a.goView('voice'); a.dirty(); await frame(); out.push(title()); a.goView('pads'); a.dirty(); await frame(); out.push(title()); }
      return out.join(' '); }""")
    add(res, 'App', 'D und L zeigen das zuletzt markierte Drumkit', kits == 'A A B B A A', kits)
    page.evaluate("() => { const a = groovebox; delete a.project.instruments[0x40]; delete a.project.instruments[0x41]; a.ui.instId = 2; a.go('song'); }")

    # TABLE: a page inside INST, only for an instrument that has one; TABLE nn (its TIC) on the INST top row;
    # the COMMANDS list writes into the table row; it shows every command, group by group (accordion)
    tb = page.evaluate("""async () => { const a = groovebox, p = a.project, I = (ev) => a.screenInput(ev); const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const inst = p.instruments[2]; const keep = JSON.stringify({ tic: inst.tic, table: inst.table ?? null });
      a.ui.instId = 2; a.go('inst'); a.ui.inst.row = 0; for (let k = 0; k < 3; k++) I({ type: 'move', dir: 'right' }); const last = a.ui.inst.tcol;
      inst.table = { rows: Array.from({ length: 16 }, (_, k) => ({ n: k === 5 ? 7 : 0, v: null, fx: [null, null, null] })) }; inst.tic = 1;
      I({ type: 'move', dir: 'right' }); const noTable = a.ui.inst.tcol === last + 1; I({ type: 'edit', dir: 'right' }); I({ type: 'edit', dir: 'right' });
      const tic = inst.tic; a.dirty(); await frame(); const instTxt = document.querySelector('#screen').innerText.split('\\n')[2];
      I({ type: 'a' }); const here = a.ui.screen;
      a.ui.table = { row: 1, col: 0 }; I({ type: 'edit', dir: 'up' }); const n = inst.table.rows[1].n;
      a.ui.table.col = 2; a.ui.last.fx = { c: 'CUT', a: 0x30 }; I({ type: 'edit', dir: 'up' }); const list = a.ui.screen;
      // walk the whole list: every group opened in turn shows all its commands
      const seen = new Set(); const groups = ['g:seq', 'g:inst', 'g:mods', 'g:mix'];
      for (const g of groups) { a.ui.fxhelp.cur = g; a.ui.fxhelp.open = null; I({ type: 'a' });
        for (let k = 0; k < 16; k++) { I({ type: 'move', dir: 'down' }); a.dirty(); await frame(); const t = document.querySelector('#screen').innerText; for (const m of t.matchAll(/\\b([A-Z]{2}[A-Z0-9]) [A-Z]/g)) seen.add(m[1]); } }
      const openCount = (await (async () => { a.ui.fxhelp.cur = 'g:mods'; a.ui.fxhelp.open = 'seq'; I({ type: 'a' }); return a.ui.fxhelp.open; })());
      a.ui.fxhelp.cur = 'MR2'; I({ type: 'a' }); const back = a.ui.screen, cmd = inst.table.rows[1].fx[0]?.c;
      a.dirty(); await frame(); const row = document.querySelector('#screen').innerText.split('\\n')[4];
      const { COMMAND_ORDER } = await import('./js/sequencer/commands.js'); const missing = COMMAND_ORDER.filter((c) => !seen.has(c));
      const r = JSON.parse(keep); inst.tic = r.tic; if (r.table) inst.table = r.table; else delete inst.table; a.go('song');
      return { tic, instTic: noTable && /TABLE 03|TBL03/.test(instTxt), here, n, list, all: COMMAND_ORDER.length, missing: missing.join(' '), open: openCount, back, cmd, row }; }""")
    ok = tb['tic'] == 3 and tb['instTic'] and tb['here'] == 'table' and tb['n'] == 12 and tb['list'] == 'fxhelp' and tb['all'] >= 34 and not tb['missing'] and tb['open'] == 'mods' and tb['back'] == 'table' and tb['cmd'] == 'MR2' and 'MR2' in tb['row']
    add(res, 'App', 'TABLE pro Instrument, TABLE TIC im INST, COMMANDS gruppiert (alle sichtbar, Akkordeon)', ok, str(tb))

    # screen dark: playback stops, the output goes silent at once and the audio engine is shut down;
    # the next tap builds it anew
    page.evaluate("() => { const a = groovebox; a.go('song'); a.ui.perf = false; a.engine.unlock(); a.player.start({ mode: 'song', row: 0 }); }"); time.sleep(0.4)
    sl = page.evaluate("""async () => { const a = groovebox; const was = a.player.playing;
      Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
      const stopped = !a.player.playing; await new Promise((r) => setTimeout(r, 150)); const gone = a.engine.ctx === null;
      Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
      return { was, stopped, gone, msg: a.ui.msg?.text ?? a.ui.msg ?? '' }; }""")
    page.mouse.click(195, 300); time.sleep(0.3)
    sl['back'] = page.evaluate("() => groovebox.engine.ctx?.state ?? 'none'")
    add(res, 'App', 'Bildschirm dunkel: Wiedergabe stoppt, Audio wird ganz beendet, Tippen startet neu', sl['was'] and sl['stopped'] and sl['gone'] and sl['back'] == 'running', str(sl))

    # the screen stays on while the song plays (wake lock), and is let go when it stops
    wl = page.evaluate("""async () => { const a = groovebox; const log = [];
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async (type) => { log.push('req ' + type);
        const s = new EventTarget(); s.release = async () => { log.push('release'); s.dispatchEvent(new Event('release')); }; return s; } } });
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      a.engine.unlock(); a.player.start({ mode: 'song', row: 0 }); await frame(); await frame(); const held = a.screenHeld();
      a.player.stop(); await frame(); await frame(); return { held, after: a.screenHeld(), log: log.join(', ') }; }""")
    add(res, 'App', 'Bildschirm bleibt beim Abspielen an (Wake Lock), nach Stopp freigegeben', wl['held'] and not wl['after'] and wl['log'] == 'req screen, release', str(wl))

    # drum kit: FILTER row in INST (before the pads) sets the kit's own low pass
    kf = page.evaluate("""async () => { const a = groovebox, p = a.project; const id = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'kit'));
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      a.ui.instId = id; a.go('inst'); a.ui.inst.row = 3; a.ui.inst.col = 0; a.screenInput({ type: 'edit', dir: 'down' });
      const cut = p.instruments[id].p.cutoff; a.ui.inst.row = 4; a.ui.inst.col = 2; const lvl0 = p.instruments[id].pads[0].p.level; a.screenInput({ type: 'edit', dir: 'right' });
      const padEdited = p.instruments[id].pads[0].p.level === lvl0 + 1; p.instruments[id].pads[0].p.level = lvl0; p.instruments[id].p.cutoff = 255;
      a.ui.inst.row = 3; a.dirty(); await frame(); const txt = document.querySelector('#screen').innerText; a.go('song');
      return { cut, padEdited, row: txt.includes('FILTER') && txt.includes('CUT') && txt.includes('RES') }; }""")
    add(res, 'App', 'Drumkit: Zeile FILTER vor den Pads (CUT, RES), Pads weiter bearbeitbar', kf['cut'] == 255 - 16 and kf['padEdited'] and kf['row'], str(kf))

    # INST keeps working when the instrument changes under a cursor row the new one does not have (kit pad 16 or FM's last row → synth)
    ir = page.evaluate("""async () => { const a = groovebox, p = a.project, out = [];
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const synth = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'synth')), kit = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'kit'));
      p.instruments[0x42] = JSON.parse(JSON.stringify(p.instruments[synth])); const { setInstType } = await import('/js/screens/instrument.js'); setInstType(a, 0x42, 'fm');
      for (const [from, row] of [[kit, 19], [0x42, 40]]) {
        a.ui.instId = from; a.go('inst'); a.ui.inst.row = row; a.dirty(); await frame();
        a.ui.instId = synth; a.ui.msg = null; a.dirty(); await frame();
        out.push(a.ui.screen + ' ' + a.ui.inst.row + ' ' + (a.ui.msg?.text ?? '') + ' ' + document.querySelector('#screen').innerText.includes('MODULE'));
        a.screenInput({ type: 'move', dir: 'down' }); }
      delete p.instruments[0x42]; a.go('song'); return out; }""")
    add(res, 'App', 'INST bleibt bedienbar, wenn das Instrument unter einer zu tiefen Cursor-Zeile wechselt', all(x.startswith('inst ') and 'FAILED' not in x and x.endswith('true') for x in ir), str(ir))

    # undo while playing: voices and effects of unchanged instruments keep running
    sm = page.evaluate("""async () => { const a = groovebox, p = a.project, e = a.engine; a.go('song'); a.player.start({ mode: 'song', row: 0 });
      await new Promise((r) => setTimeout(r, 600));
      const vs = [...e.voices.values()], fx = e.ch.flatMap((c) => c.slots.map((s) => s.fx));
      a.snapshot(); const ph = Object.keys(p.phrases)[0]; p.phrases[ph][5].v = 0x33; a.undo();
      await new Promise((r) => setTimeout(r, 100));
      const same = vs.length > 0 && vs.every((v) => [...e.voices.values()].includes(v)), fxSame = e.ch.flatMap((c) => c.slots.map((s) => s.fx)).every((f, i) => f === fx[i]);
      a.player.stop(); return { voices: vs.length, same, fxSame }; }""")
    add(res, 'App', 'Undo während der Wiedergabe baut Stimmen und Effekte nicht neu', sm['same'] and sm['fxSame'], str(sm))
    # SONG -> CHAIN only on a cell with a chain, CHAIN -> PHRASE only on a row with a phrase
    vb = page.evaluate("""() => { const a = groovebox, p = a.project, u = a.ui; a.go('song');
      const col = 7; let row = p.song.findIndex((r) => r[col] === null); u.song.col = col; u.song.row = row; u.track = col; a.goView('chain'); const blocked = u.screen === 'song' && /NO CHAIN HERE/.test(u.msg?.text ?? '');
      let fr = -1, fc = -1; for (let c = 0; c < 8 && fr < 0; c++) { const r = p.song.findIndex((x) => x[c] !== null); if (r >= 0) { fr = r; fc = c; } }
      u.song.col = fc; u.song.row = fr; u.track = fc; a.goView('chain'); const opened = u.screen === 'chain';
      const ch = p.chains[u.chainId]; const er = ch.findIndex((r) => !r || r.p === null); u.chain.row = er; a.goView('phrase'); const blocked2 = er >= 0 && u.screen === 'chain' && /NO PHRASE HERE/.test(u.msg?.text ?? '');
      u.chain.row = ch.findIndex((r) => r && r.p !== null); a.goView('phrase'); const opened2 = u.screen === 'phrase'; a.go('song'); return { row, blocked, opened, blocked2, opened2 }; }""")
    add(res, 'App', 'SONG→CHAIN nur mit Chain in der Zelle, CHAIN→PHRASE nur mit Phrase in der Zeile', vb['blocked'] and vb['opened'] and vb['blocked2'] and vb['opened2'], str(vb))

    # WAV export from the TRANSFER page: EDIT on EXPORT WAV MIX opens the window, EXPERT END
    # SEAMLESS; EDIT on START renders the whole song and downloads it (24 bit, peaks under -1 dBFS)
    wx = page.evaluate("""async () => { const a = groovebox, u = a.ui; a.go('transfer'); a.pick('EXPORT', 'WAV MIX'); a.press();
      const { exportRows } = await import('/js/screens/export.js'); const keep = JSON.stringify(u.export); const s = u.export;
      Object.assign(s, { expert: true, end: 0, loops: 1, bits: 0, rate: 0 }); s.row = exportRows(s).indexOf('end'); a.screenInput({ type: 'edit', dir: 'right' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const txt = document.querySelector('#screen').innerText, label = txt.includes('TRANSFER/WAV MIX') && txt.includes('SEAMLESS LOOP');
      s.row = exportRows(s).indexOf('go'); a.lastDownload = null; const t0 = performance.now(); a.screenInput({ type: 'a' });
      while (!a.lastDownload && performance.now() - t0 < 120000) await new Promise((r) => setTimeout(r, 200));
      const d = a.lastDownload; u.export = JSON.parse(keep); if (!d) return { label, done: false, msg: u.msg?.text };
      const { decodeWav } = await import('/js/state/wav.js'); const w = decodeWav(await d.blob.arrayBuffer());
      let peak = 0; for (const c of w.channels) for (let i = 0; i < c.length; i += 5) peak = Math.max(peak, Math.abs(c[i]));
      a.go('song');
      return { label, done: true, name: d.name, mb: +(d.size / 1048576).toFixed(1), bits: w.bits, sr: w.sampleRate, sec: +(w.channels[0].length / w.sampleRate).toFixed(2), peakDb: +(20 * Math.log10(peak)).toFixed(1), s: +((performance.now() - t0) / 1000).toFixed(1) }; }""")
    add(res, 'App', 'Export WAV über die PROJECT-Seite: Fenster, ganzer Mix nahtlos (Datei, 24 Bit, Spitzen unter -1 dBFS)',
        wx.get('label') and wx.get('done') and wx['name'].endswith('-mix-loop-' + str(page.evaluate("() => Math.round(groovebox.project.bpm)")) + 'bpm.wav') and wx['bits'] == 24 and wx['sec'] > 1 and wx['peakDb'] <= -0.99, str(wx))

    # ENVELOPES are a view of INST: an OPT tap or the line KNOBS PARAMS ENVELOPE, which the arrows reach; drums per pad
    # (AMP attack edits the pad); ←→ on the first line takes the next one; OPT goes back; the line under the knobs has the main one too
    ev = page.evaluate("""async () => { const a = groovebox, p = a.project, u = a.ui, I = (type, dir) => a.screenInput({ type, dir });
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), text = () => document.querySelector('#screen').innerText;
      const first = (t) => Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === t)), now = () => document.querySelector('[data-instview].i')?.dataset.instview;
      const kit = first('kit'); u.instId = kit; a.go('inst'); u.inst.view = null; u.inst.row = 6; I('b'); await frame();
      const pad = u.pad, opened = u.screen === 'inst' && u.inst.view === 'env', txt = text(), v = p.instruments[kit].pads[pad].p, a0 = v.attack;
      while (u.inst.row > 3) I('move', 'up'); const k0 = u.env.k; 
      const seen = []; for (let n = 0; n < 8; n++) { seen.push(u.inst.row); I('move', 'down'); if (u.inst.row === 3) break; }
      let edited = false; for (let r = 5; r < 9 && !edited; r++) { u.inst.row = r; I('edit', 'right'); edited = v.attack === a0 + 1; } v.attack = a0;
      u.inst.row = 3; I('move', 'right'); const cycled = u.env.k !== k0; I('b'); const back = u.inst.view !== 'env' && u.screen === 'inst';
      const syn = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'synth' && !p.instruments[k].macros)); u.instId = syn; u.inst.row = 0; a.dirty(); await frame();
      const way = [0]; for (let n = 0; n < 9; n++) { I('move', 'down'); way.push(u.inst.row); if (!u.inst.row) break; }
      const envs = () => p.instruments[syn].modules.filter((x) => x.type === 'env'), keep = envs().map((x) => ({ ...x.p }));
      u.inst.row = 5; u.env.k = 0; u.env.col = 0; u.msg = null; I('edit', 'up'); await frame(); const strip = envs().filter((x, i) => x.p.a !== keep[i].a).length === 1 && /ATTACK/.test(text()); envs().forEach((x, i) => Object.assign(x.p, keep[i]));
      a.go('song'); return { opened, pad, graph: /AMP/.test(txt) && txt.includes('ATTACK') && txt.includes('HOLD') && /DECAY|RING/.test(txt), edited, cycled, back, way, strip }; }""")
    add(res, 'App', 'ENVELOPES: Ansicht auf INST per OPT und mit den Pfeilen, Drums pro Pad (A/H/D), Werte bearbeitbar, auch an der Linie unter den Knobs',
        ev['opened'] and ev['pad'] == 2 and ev['graph'] and ev['edited'] and ev['cycled'] and ev['back'] and ev['strip'] and ev['way'] == [0, 1, 2, 2.5, 3, 4, 5, 0], str(ev))

    # sampler: ●REC records the microphone (a fake one here) into a new sample of this sampler
    ctx.grant_permissions(['microphone'])
    mr = page.evaluate("""async () => { const a = groovebox, p = a.project, u = a.ui;
      const smp = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'sampler'));
      u.instId = smp; a.go('inst'); u.inst.row = 3; u.inst.col = 1; const before = p.instruments[smp].sample;
      a.screenInput({ type: 'a' });
      const t0 = performance.now(); while (!u.micRec && performance.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 50));
      const started = !!u.micRec; await new Promise((r) => setTimeout(r, 1200));
      const txt = document.querySelector('#screen').innerText;
      a.screenInput({ type: 'a' });
      const t1 = performance.now(); while (p.instruments[smp].sample === before && performance.now() - t1 < 5000) await new Promise((r) => setTimeout(r, 50));
      const id = p.instruments[smp].sample, e = await a.engine.samples.ensure(id);
      let peak = 0; for (const x of e?.ch?.[0] ?? []) peak = Math.max(peak, Math.abs(x));
      u.inst.col = 0; a.go('song');
      return { started, shown: txt.includes('REC') && txt.includes('STOP'), before, id, secs: e?.ch ? +(e.ch[0].length / e.sr).toFixed(2) : 0, peak: +peak.toFixed(3), msg: u.msg?.text }; }""")
    add(res, 'App', 'Sampler ●REC: Mikrofon aufnehmen, wird neues Sample im Sampler', mr['started'] and mr['shown'] and mr['id'] != mr['before'] and 0.8 < mr['secs'] < 2.5 and mr['peak'] > 0.001, str(mr))

    # SLICES FREE: EDIT on the SLICES line opens the slice editor; add, move, delete, back
    sl = page.evaluate("""async () => { const a = groovebox, p = a.project, u = a.ui;
      const smp = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'sampler')), inst = p.instruments[smp];
      const keep = JSON.stringify({ p: inst.p, cuts: inst.cuts ?? null, cutsFor: inst.cutsFor ?? null });
      await a.engine.samples.ensure(inst.sample);
      u.instId = smp; a.go('inst'); inst.p.slice = 4; u.inst.row = 4 + 1; // SLICES is the second sampler parameter
      const { SAMPLER_PARAMS } = await import('/js/state/schema.js'); u.inst.row = 4 + SAMPLER_PARAMS.findIndex((d) => d.k === 'slice');
      a.screenInput({ type: 'a' }); const opened = u.screen === 'cuts';
      const n0 = inst.cuts.length; u.cuts.row = 1; u.cuts.sel = 0;
      a.screenInput({ type: 'aDouble' }); const added = inst.cuts.length === Math.min(16, n0 + 1);
      const x0 = inst.cuts[1]; a.screenInput({ type: 'edit', dir: 'up' }); const moved = inst.cuts[1] > x0;
      a.screenInput({ type: 'del' }); const deleted = inst.cuts.length === n0;
      a.screenInput({ type: 'b' }); const back = u.screen === 'inst';
      const k = JSON.parse(keep); inst.p = k.p; if (k.cuts) inst.cuts = k.cuts; else delete inst.cuts; if (k.cutsFor) inst.cutsFor = k.cutsFor; else delete inst.cutsFor;
      a.go('song'); return { opened, n0, added, moved, deleted, back }; }""")
    add(res, 'App', 'SLICES FREE: Editor öffnet, Slice hinzufügen, verschieben, löschen', sl['opened'] and sl['n0'] >= 1 and sl['added'] and sl['moved'] and sl['deleted'] and sl['back'], str(sl))

    # idle voices sleep: a synth note dies away, the voice stops its oscillators; the next note wakes it
    zz = page.evaluate("""async () => { const a = groovebox, p = a.project, e = a.engine;
      const syn = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'synth'));
      e.unlock(); e.preview(syn, 48); const v = e.voice(16, syn);
      const awake = !v.asleep && v.sources.length > 0;
      const t0 = performance.now(); while (!v.asleep && performance.now() - t0 < 6000) await new Promise((r) => setTimeout(r, 100));
      const slept = !!v.asleep, srcAsleep = v.sources.length, after = +((performance.now() - t0) / 1000).toFixed(1);
      e.preview(syn, 48); const woke = !v.asleep && v.sources.length > 0;
      return { awake, slept, srcAsleep, after, woke }; }""")
    add(res, 'App', 'Leerlauf: Synth-Stimme schläft nach dem Ausklingen, nächster Ton weckt sie', zz['awake'] and zz['slept'] and zz['srcAsleep'] == 0 and zz['woke'], str(zz))

    # GROOVE (G above CHAIN, on the map only while on CHAIN): edit a groove, give it to a track; the mixer shows G instead of the swing
    gv = page.evaluate("""async () => { const a = groovebox, p = a.project, I = (ev) => a.screenInput(ev), frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const keep = JSON.stringify({ g: p.grooves ?? null, t: p.tracks.map((t) => t.groove ?? 0) });
      a.go('chain'); a.goView('groove'); const here = a.ui.screen;
      a.ui.groove = { row: 0, g: 1, col: 0 }; I({ type: 'edit', dir: 'right' }); const g = a.ui.groove.g;
      I({ type: 'move', dir: 'down' }); I({ type: 'edit', dir: 'right' }); const len = p.grooves[2].t.length;
      I({ type: 'move', dir: 'down' }); I({ type: 'edit', dir: 'right' }); const t0 = p.grooves[2].t[0];
      I({ type: 'move', dir: 'down' }); I({ type: 'move', dir: 'right' }); I({ type: 'edit', dir: 'right' }); I({ type: 'edit', dir: 'right' }); const tg = p.tracks[1].groove;
      a.dirty(); await frame(); const txt = document.querySelector('#screen').innerText;
      a.go('mixer'); a.ui.mixer.row = 1; a.dirty(); await frame(); const mix = document.querySelector('#screen').innerText;
      const r = JSON.parse(keep); if (r.g) p.grooves = r.g; p.tracks.forEach((t, i) => { t.groove = r.t[i]; }); a.go('song');
      return { here, g, len, t0, tg, shown: txt.includes('GROOVE') && txt.includes('TRACKS'), mixG: mix.includes('G2') }; }""")
    add(res, 'App', 'GROOVE: Seite unter CHAIN, Groove bearbeiten, Spur zuweisen, MIXER zeigt G statt Swing',
        gv['here'] == 'groove' and gv['g'] == 2 and gv['len'] == 3 and gv['t0'] == 9 and gv['tg'] == 2 and gv['shown'] and gv['mixG'], str(gv))

    # live tables: a key of the mini piano runs the instrument's table (stopped: own clock; playing: the
    # song's grid); after the key is up the table stops; a live pad starts a kit's table
    lt = page.evaluate("""async () => { const a = groovebox, p = a.project, pl = a.player, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      a.engine.unlock(); a.go('inst'); a.ui.instId = 2; const inst = p.instruments[2]; const keep = JSON.stringify({ tic: inst.tic, table: inst.table ?? null });
      inst.tic = 1; inst.table = { rows: Array.from({ length: 16 }, (_, k) => ({ n: [0, 12, 7, 5][k % 4], v: null, fx: [null, null, null] })) };
      a.ui.kbdBase = 60; a.dirty(); await wait(80); const key = document.querySelector('[data-note="60"]'); const down = () => key.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 41 }));
      const up = () => window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 41 }));
      down(); await wait(250); const T1 = pl.tbl[16]; const rows1 = T1 ? T1.row : -1; const clock = !!pl.liveClock;
      up(); await wait(2600); const stopped = pl.tbl[16] === null || pl.tbl[16].until !== null && pl.tbl[16] !== T1;
      a.player.start({ mode: 'song', row: 0 }); await wait(300);
      down(); await wait(250); const T2 = pl.tbl[16]; const rows2 = T2 ? T2.row : -1; up();
      a.player.stop(); await wait(100);
      const kit = p.instruments[1]; const keepK = JSON.stringify({ tic: kit.tic, table: kit.table ?? null });
      kit.table = { rows: Array.from({ length: 16 }, () => ({ n: 0, v: null, fx: [null, null, null] })) };
      a.hitPad(1, 2, null, true); const kt = pl.tbl[16]; const kitLive = !!kt && kt.kit && kt.pad === 2;
      const r = JSON.parse(keep); inst.tic = r.tic; if (r.table) inst.table = r.table; else delete inst.table;
      const rk = JSON.parse(keepK); kit.tic = rk.tic; if (rk.table) kit.table = rk.table; else delete kit.table;
      pl.tbl[16] = null; a.go('song');
      return { rows1, clock, stopped, rows2, kitLive }; }""")
    add(res, 'App', 'Tabellen beim Live-Spiel: Klavier im Stand und beim Abspielen, Ende nach dem Loslassen, Live-Pads',
        lt['rows1'] > 2 and lt['clock'] and lt['stopped'] and lt['rows2'] > 2 and lt['kitLive'], str(lt))

    # SAMPLE EDIT: EDIT+RIGHT on a sample in the list opens it; START, END, fades, NORMALIZE, REVERSE;
    # SAVE makes a new sample, the original stays
    se = page.evaluate("""async () => { const a = groovebox, I = (ev) => a.screenInput(ev);
      a.go('samples'); a.ui.samples.row = 3; I({ type: 'edit', dir: 'right' });
      const opened = a.ui.screen, id = a.ui.smpedit.id; await a.engine.samples.ensure(id);
      const e = a.engine.samples.info(id), n0 = e.ch[0].length, first0 = e.ch[0][1000];
      I({ type: 'edit', dir: 'up' }); I({ type: 'move', dir: 'down' }); I({ type: 'edit', dir: 'down' });
      I({ type: 'move', dir: 'down' }); I({ type: 'edit', dir: 'up' }); I({ type: 'move', dir: 'down' }); I({ type: 'edit', dir: 'up' });
      I({ type: 'move', dir: 'down' }); I({ type: 'a' }); I({ type: 'move', dir: 'down' }); I({ type: 'a' });
      I({ type: 'move', dir: 'down' }); I({ type: 'a' });
      for (let k = 0; k < 60 && !a.ui.smpedit.saved; k++) await new Promise((r) => setTimeout(r, 50));
      const nid = a.ui.smpedit.saved, ne = nid && a.engine.samples.info(nid);
      let peak = 0; if (ne) for (const x of ne.ch[0]) peak = Math.max(peak, Math.abs(x));
      const res = { opened, id, nid, ratio: ne ? +(ne.ch[0].length / n0).toFixed(3) : 0, peak: +peak.toFixed(3), ends: ne ? [ne.ch[0][0], ne.ch[0][ne.ch[0].length - 1]] : null,
        orig: e.ch[0].length === n0 && e.ch[0][1000] === first0 };
      if (nid) await a.engine.samples.remove(nid);
      I({ type: 'b' }); res.back = a.ui.screen; a.go('song');
      return res; }""")
    add(res, 'App', 'SAMPLE EDIT: EDIT+→ in der Liste, bearbeiten, SAVE legt eine Kopie an, Original bleibt',
        se['opened'] == 'smpedit' and bool(se['nid']) and se['ratio'] == 0.9 and abs(se['peak'] - 0.95) < 0.002 and se['ends'] == [0, 0] and se['orig'] and se['back'] == 'samples', str(se))

    # redraws replace only the rows that changed: while a phrase plays, a few rows per redraw, and the text stays whole
    rd = page.evaluate("""async () => { const a = groovebox; a.go('phrase'); a.dirty();
      await new Promise((r) => setTimeout(r, 300));
      const r0 = a.redrawnRows, d0 = a.draws; a.player.start({ mode: 'phrase', track: a.ui.track, phraseId: a.ui.phraseId }, 0);
      await new Promise((r) => setTimeout(r, 2000)); a.player.stop();
      const rows = a.redrawnRows - r0, draws = a.draws - d0;
      const lines = document.querySelector('#screen').innerText.split('\\n').length;
      return { rows, draws, perDraw: Math.round(rows / Math.max(1, draws) * 10) / 10, lines, els: document.querySelectorAll('#screen > .ln').length }; }""")
    add(res, 'App', 'Neuzeichnen: nur geänderte Zeilen, beim Abspielen wenige je Bild', rd['draws'] > 10 and rd['perDraw'] < 8 and rd['els'] == 21, str(rd))

    # SAMPLE pads: on the D page, MODEL to SAMPLE takes a sample, the sample column goes through the library
    sp = page.evaluate("""async () => { const a = groovebox, p = a.project, u = a.ui;
      const kit = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'kit')), pad = p.instruments[kit].pads[5];
      const keep = JSON.stringify(pad);
      u.instId = kit; u.pad = 5; u.pads.i = 5; a.go('voice'); u.voice.row = 0; u.voice.col = 2;
      let guard = 0; while (pad.model !== 8 && guard++ < 24) a.screenInput({ type: 'edit', dir: 'right' });
      const model = pad.model === 8, first = pad.sample;
      u.voice.row = 0; u.voice.col = 1; a.dirty(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const shown = document.querySelector('#screen').innerText.includes(first);
      a.screenInput({ type: 'edit', dir: 'right' }); const next = pad.sample !== first;
      for (const k of Object.keys(pad)) delete pad[k]; Object.assign(pad, JSON.parse(keep)); a.go('song');
      return { model, first, shown, next }; }""")
    add(res, 'App', 'SAMPLE-Pads: Modell SAMPLE nimmt ein Sample, Spalte blättert durch die Bibliothek', sp['model'] and bool(sp['first']) and sp['shown'] and sp['next'], str(sp))

    # DRUM SYNTH's picture: the hit rendered with the pad's own settings, a square pulled with a finger turns its
    # knobs and stays under the finger, a tap plays the pad, one undo takes a pull back
    # (an electric pad of an older song; the simulated drums' pictures: tests/drums.py)
    page.evaluate("""async () => { const a = groovebox, p = a.project, u = a.ui; const kit = Number(Object.keys(p.instruments).find((k) => p.instruments[k].type === 'kit')), keep = JSON.stringify(p.instruments[kit].pads[0]);
      p.instruments[kit].pads[0] = (await import('./js/state/bakedkits.js')).bakedKit('JUNGLE').pads[0];
      window.dk = { kit, keep, pad: () => p.instruments[kit].pads[0].p, hits: 0, hit: a.hitPad }; a.hitPad = (...x) => { dk.hits++; return dk.hit.apply(a, x); };
      u.instId = kit; u.pad = 0; u.pads.i = 0; a.go('voice'); u.voice.keep = {}; Object.assign(dk.pad(), { cutoff: 255, reso: 0, envmod: 0, level: 180 }); a.dirty(); }""")
    squares = "() => [...document.querySelectorAll('#screen svg.gfx rect[width=\"10\"]')].map((r) => { const q = r.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; })"
    wave = "() => document.querySelector('#screen svg.gfx path.px-e')?.getAttribute('d') ?? ''"
    dg = []
    for knob, row, col, i, dx, dy, keys in [('CUTOFF', 2, 0, 0, -70, -12, ['cutoff', 'reso']), ('DECAY', 1, 2, 1, -40, 0, ['decay']), ('PITCH', 1, 1, 0, 0, -20, ['pitch']), ('TUNE', 1, 0, 1, 40, -20, ['ptime', 'tune']), ('DRIVE', 2, 1, 0, 0, -40, ['drive'])]:
        page.evaluate("([r, c]) => { Object.assign(groovebox.ui.voice, { row: r, col: c }); groovebox.dirty(); }", [row, col]); time.sleep(0.4)
        at = page.evaluate(squares)[i]; was = page.evaluate("() => ({ ...dk.pad() })"); w0 = page.evaluate(wave)
        page.mouse.move(*at); page.mouse.down()
        for k in range(1, 9): page.mouse.move(at[0] + dx * k / 8, at[1] + dy * k / 8); time.sleep(0.02)
        page.mouse.up(); time.sleep(0.4)
        now = page.evaluate("() => ({ ...dk.pad() })"); near = min(abs(q[0] - at[0] - dx) + abs(q[1] - at[1] - dy) for q in page.evaluate(squares))
        changed = sorted(k for k in now if now[k] != was[k]); redrawn = page.evaluate(wave) != w0 or knob == 'DRIVE'
        page.evaluate("groovebox.undo()"); undone = page.evaluate("() => ({ ...dk.pad() })") == was
        dg.append((knob, changed == sorted(keys), near < 8, redrawn, undone, changed, round(near, 1)))
    # a finger that runs over the whole page: the picture stays the same one, every square whole inside it, and out there nothing moves
    field = page.evaluate("() => { const r = document.querySelector('[data-drumgraph]').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }")
    boxes = "() => [...document.querySelectorAll('#screen svg.gfx rect[width=\"10\"]')].map((r) => { const q = r.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; })"
    kept = []
    for row, col in [(1, 0), (1, 1), (1, 2), (1, 3), (2, 0), (2, 1), (2, 2), (2, 3)]:
        page.evaluate("([r, c]) => { Object.assign(groovebox.ui.voice, { row: r, col: c }); groovebox.dirty(); }", [row, col]); time.sleep(0.15)
        n = len(page.evaluate(squares))
        for i in range(n):
            page.evaluate("([r, c]) => { Object.assign(groovebox.ui.voice, { row: r, col: c }); groovebox.dirty(); }", [row, col]); time.sleep(0.1)
            at = page.evaluate(squares)[i]; view = page.evaluate("() => groovebox.ui.voice.row * 10 + groovebox.ui.voice.col"); inside = True
            page.mouse.move(*at); page.mouse.down()
            for x, y in [(400, 20), (400, 880), (4, 880), (4, 20)]:
                page.mouse.move(x, y, steps=5); time.sleep(0.05)
                bs = page.evaluate(boxes); inside &= len(bs) == n and all(b[0] >= field[0] - 1 and b[1] >= field[1] - 1 and b[2] <= field[2] + 1 and b[3] <= field[3] + 1 for b in bs)
            still = page.evaluate("() => JSON.stringify(dk.pad())"); page.mouse.move(4, 700, steps=4); still = still == page.evaluate("() => JSON.stringify(dk.pad())")
            page.mouse.up(); page.evaluate("groovebox.undo()"); kept.append((row, col, i, inside, still))
    add(res, 'App', 'DRUM SYNTH: Ziehen bleibt im Bild, auch wenn der Finger über die ganze Seite läuft', len(kept) >= 11 and all(k[3] and k[4] for k in kept), str([k for k in kept if not (k[3] and k[4])] or len(kept)))
    mid = page.evaluate("() => { const r = document.querySelector('[data-drumgraph]').getBoundingClientRect(); dk.hits = 0; return [r.x + r.width / 2, r.y + r.height / 2]; }")
    page.mouse.click(*mid); tap = page.evaluate("() => dk.hits") == 1
    page.evaluate("() => { const a = groovebox, pad = a.project.instruments[dk.kit].pads[0]; a.hitPad = dk.hit; for (const k of Object.keys(pad)) delete pad[k]; Object.assign(pad, JSON.parse(dk.keep)); delete window.dk; a.go('song'); }")
    add(res, 'App', 'DRUM SYNTH: Bild zeigt den Klang, Griffe drehen die Regler, Tipp spielt, ein Undo pro Zug', tap and all(all(x[1:5]) for x in dg), f'{dg}, Tipp {tap}')

    quiet_console(res, 'Bedienung', errors)
    ctx.close()
    return res


def storage_checks(browser, base):
    """Old and new files mixed after an update; saving, export, import, autosave."""
    res = []
    # right after an update a cached old file can meet new ones: the page fetches all again and starts, and gives up after two tries
    old = re.sub(r'export const viewOf.*', '', open(os.path.join(ROOT, 'js/screens/drumgraph.js')).read())
    def rescue_try(bad):
        ctx = browser.new_context(); pg = ctx.new_page(); hits = []
        def serve_old(route):
            hits.append(1)
            if len(hits) <= bad: route.fulfill(body=old, content_type='text/javascript')
            else: route.continue_()
        pg.route('**/js/screens/drumgraph.js', serve_old)
        loads = []; pg.on('load', lambda _: loads.append(1))
        pg.goto(base + '/index.html?test') # (below not time.sleep: the route needs the loop)
        for _ in range(100):
            pg.wait_for_timeout(200)
            if len(loads) >= bad + 1 or len(loads) >= 3: break
        pg.wait_for_timeout(1500) # it is up now, or has given up: nothing loads any more
        ready = pg.evaluate("() => document.documentElement.dataset.ready ?? ''"); ctx.close()
        return ready, len(loads)
    r1, r2 = rescue_try(1), rescue_try(99)
    add(res, 'App', 'Alte und neue Dateien gemischt nach einem Update: Seite lädt sich frisch, höchstens zweimal', r1 == ('true', 2) and r2 == ('', 3), f'eine alte Datei: {r1}, dauerhaft kaputt: {r2}')
    return res + roundtrip(browser, base)


def pixel_ratio_checks(pw, base):
    """A phone with a fractional pixel ratio (Pixel 9: 2.625), set for real (not emulated: that lays out in CSS px):
    the cursor's dark field is the same in every row, with the letters 3 px below its top edge and 2 px beside."""
    import io
    from PIL import Image
    res = []
    dpr = 2.625
    b = pw.chromium.launch(executable_path=CHROME, args=[f'--force-device-scale-factor={dpr}', '--window-size=412,716'])
    try:
        page = b.new_page(no_viewport=True)
        page.goto(base + '/?test'); page.wait_for_function("() => window.groovebox", timeout=15000); time.sleep(0.8)
        page.evaluate("""() => { localStorage.setItem('groovebox.tour', 'done'); document.querySelector('.tour')?.remove(); const a = groovebox;
          for (const row of a.project.song) row.fill(null); for (let r = 0; r < 16; r++) a.project.song[r][3] = 0x40 + r; a.go('song'); a.dirty(); }""")
        time.sleep(0.3)
        fields = []
        for row in range(16):
            page.evaluate(f"() => {{ groovebox.ui.song.row = {row}; groovebox.ui.song.col = 3; groovebox.dirty(); }}"); time.sleep(0.08)
            r = page.evaluate("""() => { const d = devicePixelRatio, c = document.querySelector('#screen .s-c'), b = c.getBoundingClientRect(), ln = c.closest('.ln').getBoundingClientRect();
              return { x: b.left * d, w: b.width * d, top: ln.top * d }; }""")
            im = Image.open(io.BytesIO(page.screenshot())).convert('L'); px = im.load()
            top = round(r['top'])
            # down a column inside the field beside the letters, and across it at the letters' top
            xc = int(r['x'] + round(2 * dpr) - 1)
            dark = [y - top for y in range(top - 3, top + int(18 * dpr)) if px[xc, y] < 110]
            yc = top + round(5 * dpr)
            across = [x for x in range(int(r['x']) - 2, int(r['x'] + r['w']) + 2) if px[x, yc] < 110]
            fields.append((dark[0], dark[-1], across[0] - int(r['x']), across[-1] - int(r['x'])) if dark and across else None)
        same = len(set(fields)) == 1 and fields[0] is not None
        add(res, 'Bildschirm', f'Pixel-Verhältnis {dpr} (echt, wie Pixel 9): dunkles Feld des Kursors in allen 16 Zeilen gleich (Lage und Größe)',
            same and fields[0][1] - fields[0][0] + 1 == 39, f'{sorted(set(fields))}')
    finally:
        b.close()
    return res


def margin_checks(browser, base):
    """The spacing inside the emulated screen, the same on phone, tablet and computer: a letter is exactly as wide as a
    cell (else everything drifts to one side, away from pictures and touch targets), the frame lies as far off on every
    side, and each page keeps to its area (column 1 to 29, two free, the side column 32 to 42, one free)."""
    res, G = [], 'Abstände'
    sizes = [('Handy', 412, 915, 2.625), ('Handy schmal', 360, 740, 3), ('Handy 450 dpi', 384, 832, 2.8125), ('Tablet hoch', 800, 1280, 2), ('Tablet hoch 213 dpi', 601, 962, 1.33125),
             ('Tablet quer', 1280, 800, 2), ('Tablet quer 1138', 1138, 712, 2.25), ('Tablet quer klein', 960, 600, 1.5), ('iPad quer', 1180, 820, 2), ('Handy quer', 915, 412, 2.625),
             ('Laptop', 1440, 900, 1), ('Laptop 110 %', 1309, 818, 1.1), ('Laptop 125 %', 1536, 864, 1.25), ('Full HD', 1920, 1080, 1)]
    bad = []
    for name, w, h, dpr in sizes:
        ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        page = ctx.new_page()
        page.goto(base + '/?test&demo'); page.wait_for_selector("html[data-ready='true']", timeout=15000); time.sleep(0.3)
        m = page.evaluate("""() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), S = r('#screen'), W = r('.window'), cw = S.width / 44;
          const wide = [...document.querySelectorAll('#screen .ln')].map((l) => { const q = document.createRange(); q.selectNodeContents(l); return q.getBoundingClientRect().width / cw; });
          return { text: Math.max(...wide.map((x) => Math.abs(x - 44))), sides: [S.left - W.left, W.right - S.right, S.top - W.top, W.bottom - S.bottom], cw,
            pixel: Math.abs(cw * devicePixelRatio - Math.round(cw * devicePixelRatio)), out: W.left < -0.5 || W.right > innerWidth + 0.5 }; }""")
        if m['text'] > 0.06: bad.append(f"{name}: Zeile {m['text']:.2f} Zellen daneben")
        if max(m['sides']) - min(m['sides']) > 1.6: bad.append(f"{name}: Rahmen {' '.join('%.1f' % v for v in m['sides'])}")
        if m['pixel'] > 0.02: bad.append(f"{name}: Zelle {m['cw'] * dpr:.2f} Gerätepixel")
        if m['out']: bad.append(f'{name}: Fenster ragt heraus')
        ctx.close()
    add(res, G, f'{len(sizes)} Formate: Schrift genau auf dem Raster, Rahmen ringsum gleich weit weg', not bad, '; '.join(bad) or 'Handy, Tablet hoch und quer, Laptop, Full HD')
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=2)
    page = ctx.new_page()
    page.goto(base + '/?test&demo'); page.wait_for_selector("html[data-ready='true']", timeout=15000)
    pages = page.evaluate("""async () => {
      const a = groovebox, u = a.ui, p = a.project, { VIEWS, PARENT } = await import('./js/screens/map.js'), { SCREENS } = await import('./js/screens/index.js');
      const out = [], wait = () => new Promise((r) => setTimeout(r, 90)), kit = +Object.keys(p.instruments).find((k) => p.instruments[k].type === 'kit'), synth = +Object.keys(p.instruments).find((k) => p.instruments[k].type === 'synth');
      const look = (name) => {
        const S = document.querySelector('#screen').getBoundingClientRect(), cw = S.width / 44, lh = S.height / 21, L = [...document.querySelectorAll('#screen .ln')].map((l) => [...l.textContent]), bad = [];
        for (let y = 0; y < 21; y++) { if (L[y].length !== 44) bad.push(`Zeile ${y} hat ${L[y].length}`); if (L[y][43] !== ' ') bad.push(`Zeile ${y} bis zum Rand`); if (y < 19) for (const x of [30, 31]) if (L[y][x] !== ' ') bad.push(`Zeile ${y} neben der Seitenspalte`); if (y > 1 && y < 19 && L[y][0] !== ' ') bad.push(`Zeile ${y} am linken Rand`); }
        document.querySelectorAll('#screen svg.gfx:not(.clip) rect').forEach((e) => { const r = e.getBoundingClientRect(), x0 = (r.left - S.left) / cw, x1 = (r.right - S.left) / cw, y = (r.top - S.top) / lh; if (r.width && y > 1.98 && y < 18.9 && x0 < 31 && (x0 < 0.98 || x1 > 30.03)) bad.push(`Bild ${x0.toFixed(2)} bis ${x1.toFixed(2)}`); });
        out.push([name, [...new Set(bad)].slice(0, 3)]);
      };
      const ids = [...Object.keys(VIEWS), ...Object.keys(PARENT)].filter((id) => SCREENS[id]);
      for (const id of [...new Set(ids)]) {
        try { u.instId = ['pads', 'voice', 'plrkit', 'lanes'].includes(id) ? kit : synth; a.setTrack(0); u.menu.open = false; a.go(id); u.msg = null; a.dirty(); } catch (e) { out.push([id, [`öffnet nicht: ${e.message}`]]); continue; }
        await wait(); u.msg = null; a.dirty(); await wait(); look(id);
      }
      return out; }""")
    wrong = [f"{n}: {', '.join(b)}" for n, b in pages if b]
    add(res, G, f'{len(pages)} Seiten: linker Rand, Lücke vor der Seitenspalte und rechter Rand frei', not wrong and len(pages) > 25, '; '.join(wrong) or ', '.join(n for n, _ in pages))
    ctx.close()
    return res


def wide_checks(browser, base):
    """Landscape on tablet and computer, and the computer keyboard."""
    res = []
    for w, h in [(1280, 800), (1024, 768), (1920, 1080)]:
        ctx = browser.new_context(viewport={'width': w, 'height': h})
        page = ctx.new_page()
        page.goto(base + '/?test'); page.wait_for_function("() => window.groovebox", timeout=15000); time.sleep(0.6)
        L = page.evaluate("""() => { const r = (s) => document.querySelector(s).getBoundingClientRect();
          const H = r('.head'), D = r('.deck-dpad'), K = r('.deck-keys'), P = r('.deck-piano'), T = r('.topbar'), W = r('.window'), de = document.documentElement;
          return { wide: de.classList.contains('wide'), zoom: +document.querySelector('.head').style.zoom, ok: D.right <= H.left && K.left >= H.right && P.top >= H.bottom - 1,
            bar: Math.abs(T.left - W.left) < 1.5 && Math.abs(T.right - W.right) < 1.5, sw: de.scrollWidth, sh: de.scrollHeight }; }""")
        cut = []
        if not L['wide']: cut.append('kein Querformat')
        if not L['ok']: cut.append('Teile überlappen')
        if not L['bar']: cut.append('obere Leiste nicht bildschirmbreit')
        if L['sw'] > w + 1 or L['sh'] > h + 1: cut.append(f"Seite {L['sw']}×{L['sh']}")
        if L['zoom'] < 1.2: cut.append(f"Bildschirm nur {L['zoom']:.2f}×")
        add(res, 'Querformat', f'{w}×{h}', not cut, (', '.join(cut) + '; ' if cut else '') + f"Bildschirm {L['zoom']:.2f}× vergrößert")
        if w == 1280:
            ks = []
            page.evaluate("() => { const a = groovebox; a.go('song'); a.ui.perf = false; a.dirty(); }")
            page.evaluate("() => { const a = groovebox, p = a.project; for (let c = 0; c < 8; c++) { const r = p.song.findIndex((x) => x[c] !== null); if (r >= 0) { a.ui.song.row = r; a.ui.song.col = c; a.ui.track = c; break; } } a.dirty(); }")
            page.keyboard.down('ShiftLeft'); page.keyboard.press('ArrowRight'); page.keyboard.up('ShiftLeft'); time.sleep(0.1)
            ks.append(('LShift+→ wechselt die Ansicht', page.evaluate("() => groovebox.ui.screen") == 'chain'))
            page.evaluate("() => { const a = groovebox; a.ui.phraseId = 0x41; a.ensurePhrase(0x41); a.project.phrases[0x41][0].n = null; a.go('phrase'); a.ui.phrase.row = 0; a.ui.phrase.col = 0; a.dirty(); }")
            page.keyboard.press('KeyA'); time.sleep(0.1)
            ks.append(('A spielt C und schreibt sie in die Phrase', page.evaluate("() => groovebox.project.phrases[0x41][0].n") == 60))
            page.keyboard.press('KeyV'); page.evaluate("() => { groovebox.ui.phrase.row = 1; }"); page.keyboard.press('KeyW'); time.sleep(0.1)
            ks.append(('V eine Oktave hoch, W ist dann C#5', page.evaluate("() => groovebox.project.phrases[0x41][1].n") == 73))
            page.keyboard.press('KeyC')
            page.keyboard.press('Space'); time.sleep(0.3)
            playing = page.evaluate("() => groovebox.player.playing")
            page.keyboard.press('Space'); time.sleep(0.2)
            ks.append(('Leertaste startet und stoppt', playing and not page.evaluate("() => groovebox.player.playing")))
            page.evaluate("() => { const a = groovebox; a.go('song'); a.ui.song.row = 0; a.ui.song.col = 0; a.project.song[0][0] = null; a.dirty(); }")
            page.keyboard.press('KeyX'); time.sleep(0.1)
            ks.append(('X ist EDIT', page.evaluate("() => groovebox.project.song[0][0]") is not None))
            page.keyboard.down('KeyZ'); page.keyboard.press('KeyX'); page.keyboard.up('KeyZ'); time.sleep(0.1)
            ks.append(('Y+X (QWERTZ) löscht', page.evaluate("() => groovebox.project.song[0][0]") is None))
            failed = [n for n, ok in ks if not ok]
            add(res, 'Querformat', f'Tastatur ({len(ks)} Schritte)', not failed, ('fehlgeschlagen: ' + ', '.join(failed)) if failed else 'Shift, Pfeile, Y, X, Leertaste und Klaviatur wie geplant')
            # a computer: the song plays on in a hidden tab (a phone stops, see the mobile checks)
            page.evaluate("() => { const a = groovebox; a.go('song'); a.engine.unlock(); a.project.song[0][0] = a.project.song[0][0] ?? 0; a.player.start({ mode: 'song', row: 0 }); }"); time.sleep(0.3)
            bg = page.evaluate("""async () => { const a = groovebox; const pc = a.playsInBackground();
              Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
              const t0 = a.engine.ctx.currentTime; await new Promise((r) => setTimeout(r, 600));
              const res = { pc, playing: a.player.playing, ctx: a.engine.ctx?.state, moved: +(a.engine.ctx.currentTime - t0).toFixed(2) };
              Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
              a.player.stop(); return res; }""")
            add(res, 'Querformat', 'Computer: Song läuft in verstecktem Tab weiter', bg['pc'] and bg['playing'] and bg['ctx'] == 'running' and bg['moved'] > 0.4, str(bg))
        ctx.close()
    return res


def roundtrip(browser, base):
    """Acceptance of phase 2: export, clear the browser's data, import gives the same project and samples.
    Runs in a fresh browser profile without ?test, so storage is real but belongs to this test alone."""
    res = []
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, accept_downloads=True)
    # these pages run without ?test (real storage): the tour of a first visit would cover the keys
    ctx.add_init_script("try { localStorage.setItem('groovebox.tour', 'done'); } catch (e) {}")
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def boot(url):
        page.goto(url)
        page.wait_for_selector("html[data-ready='true'][data-storage='ready']", timeout=20000)
    def tap(sel):
        b = page.locator(sel).first.bounding_box(); page.touchscreen.tap(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); time.sleep(0.2)
    def transfer_row(name):
        page.evaluate("(name) => { const a = groovebox; a.go('transfer'); a.pick(name, 'PROJECT'); a.dirty(); }", name)
        time.sleep(0.15)
    FP = """async () => { const a = groovebox, p = a.project; const id = p.instruments[6].sample; const e = await a.engine.samples.ensure(id);
      let h = 0; if (e?.ch) for (const c of e.ch) for (let i = 0; i < c.length; i += 1) h = (h * 31 + Math.round(c[i] * 1e7)) % 2147483647;
      const copy = JSON.parse(JSON.stringify(p)); copy.instruments[6].sample = 'X'; return { json: JSON.stringify(copy), hash: h, len: e?.ch?.[0].length ?? 0, id, name: p.name }; }"""
    steps = []
    try:
        # projects saved before 12/2026 sat in one localStorage key: they must move into IndexedDB
        page.goto(f'{base}/README.md')
        page.evaluate("""async () => { const { createDemo } = await import('./js/state/demo.js');
          const a = createDemo(); a.name = 'OLD SONG A'; const b = createDemo(); b.name = 'OLD SONG B'; b.bpm = 99;
          localStorage.setItem('groovebox.projects.v1', JSON.stringify({ 'OLD SONG A': { saved: 1, data: a }, 'OLD SONG B': { saved: 2, data: b } })); }""")
        boot(f'{base}/index.html?demo')
        mig = page.evaluate("""async () => { const { storage } = await import('./js/state/storage.js'); const b = await storage.loadProject('OLD SONG B');
          return { names: storage.projects().map((x) => x.name), bpm: b?.bpm, oldKey: localStorage.getItem('groovebox.projects.v1') !== null }; }""")
        steps.append(('Alte Projekte ziehen in IndexedDB um', mig['names'] == ['OLD SONG B', 'OLD SONG A'] and mig['bpm'] == 99 and not mig['oldKey'],
                      f"Liste {', '.join(mig['names'])}, alter Schlüssel {'noch da' if mig['oldKey'] else 'entfernt'}"))
        # a full storage: the autosave fails, the panel says NOT SAVED until it works again
        page.evaluate("""() => { window.__setItem = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
          groovebox.go('song'); }""")
        tap('[data-key=a]')
        time.sleep(1.9)
        full = page.evaluate("() => ({ err: !!groovebox.ui.saveError, text: document.querySelector('#screen').innerText })")
        page.evaluate("() => { Storage.prototype.setItem = window.__setItem; }")
        tap('[data-key=a]')
        time.sleep(1.9)
        fixed = page.evaluate("() => !groovebox.ui.saveError && !document.querySelector('#screen').innerText.includes('NOT SAVED')")
        steps.append(('Warnung bei gescheitertem Autosave', full['err'] and 'NOT SAVED' in full['text'] and fixed, 'NOT SAVED erscheint und verschwindet wieder' if full['err'] and fixed else 'nicht wie erwartet'))
        page.evaluate("""async () => { const a = groovebox; let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 * 2 - 1; };
          const ch = [0, 1].map(() => Float32Array.from({ length: 44100 }, r));
          const x = await a.engine.samples.add('ROUND', ch, 44100, 50);
          a.project.instruments[6].sample = x.id; a.project.name = 'ROUNDTRIP'; a.project.bpm = 133; a.project.phrases[0][3].n = 61; a.dirty(); }""")
        before = page.evaluate(FP)
        transfer_row('EXPORT')
        with page.expect_download(timeout=15000) as dl:
            tap('[data-key=a]')
        path = dl.value.path()
        size = os.path.getsize(path)
        steps.append(('Export lädt eine Datei', size > 300000, f'{dl.value.suggested_filename}, {size // 1024} KB'))
        # clear everything this site stored, from a page of the same site that does not open the database
        page.goto(f'{base}/README.md')
        left = page.evaluate("""async () => { localStorage.clear();
          await new Promise((res) => { const r = indexedDB.deleteDatabase('groovebox'); r.onsuccess = r.onerror = r.onblocked = res; });
          return (await indexedDB.databases()).length + localStorage.length; }""")
        boot(f'{base}/index.html')
        empty = page.evaluate("() => ({ user: groovebox.engine.samples.user().length, name: groovebox.project.name })")
        steps.append(('Browserdaten gelöscht', left == 0 and empty['user'] == 0 and empty['name'] != 'ROUNDTRIP', f"Reste {left}, eigene Samples {empty['user']}, Projekt {empty['name']}"))
        transfer_row('IMPORT')
        with page.expect_file_chooser(timeout=10000) as fc:
            tap('[data-key=a]')
        fc.value.set_files(path)
        page.wait_for_function("() => groovebox.project.name === 'ROUNDTRIP'", timeout=20000)
        time.sleep(0.5)
        after = page.evaluate(FP)
        same = after['json'] == before['json'] and after['hash'] == before['hash'] and after['len'] == before['len']
        steps.append(('Import ergibt dasselbe Projekt samt Sample', same, f"Projekt gleich: {after['json'] == before['json']}, Sample gleich: {after['hash'] == before['hash']} ({after['len']} Werte, jetzt {after['id']})"))
        saved = page.evaluate("async () => { const { storage } = await import('./js/state/storage.js'); return storage.projects().map((x) => x.name); }")
        steps.append(('Importiertes Projekt steht in der Liste', 'ROUNDTRIP' in saved, ', '.join(saved)))
        time.sleep(2)  # autosave runs 1.5 s after a change
        boot(f'{base}/index.html')
        again = page.evaluate(FP)
        A, B = json.loads(before['json']), json.loads(again['json'])
        def order_path(x, y, path=''):
            # the first object whose keys come in another order
            if isinstance(x, dict) and isinstance(y, dict):
                if list(x) != list(y) and set(x) == set(y): return f"{path or '/'}: {list(x)} / {list(y)}"
                for k in x:
                    r = order_path(x[k], y.get(k), f'{path}/{k}')
                    if r: return r
            if isinstance(x, list) and isinstance(y, list):
                for i, (u, w) in enumerate(zip(x, y)):
                    r = order_path(u, w, f'{path}/{i}')
                    if r: return r
            return None
        diff = [k for k in sorted(set(A) | set(B)) if json.dumps(A.get(k), sort_keys=True) != json.dumps(B.get(k), sort_keys=True)]
        steps.append(('Nach Neuladen noch da (Autosave, Sample aus IndexedDB)', again['json'] == before['json'] and again['hash'] == before['hash'], again['name'] + (f"; anders: {', '.join(diff)}" if diff else '') + ('' if again['hash'] == before['hash'] else '; Sample anders') + ('' if diff or again['json'] == before['json'] else f"; nur die Reihenfolge der Felder: {order_path(A, B)}")))
    except Exception as e:
        steps.append(('Ablauf', False, f'{type(e).__name__}: {str(e)[:160]}'))
    for name, ok, detail in steps:
        add(res, 'Datensicherheit', name, ok, detail)
    add(res, 'Datensicherheit', 'Konsole ohne Fehler', not errors, '; '.join(errors[:3]) if errors else 'keine Fehlermeldungen')
    ctx.close()
    return res


if __name__ == '__main__':
    import check
    check.main()
