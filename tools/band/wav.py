"""wav.py OUT id:loops:play[:stems] ...   renders bands to WAV, prints loudness per 4 bars"""
import sys, base64, os, json, wave
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tests'))
from run import CHROME, serve
from bandaudio import SETUP
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
httpd, base = serve()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
    page = b.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e))); page.set_default_timeout(400000)
    page.goto(base + '/index.html?demo&test#song'); page.wait_for_selector("html[data-ready='true']")
    js = page.evaluate; js(SETUP)
    js("() => { const old = window.song; window.song = (id, on) => { const p = old(id, on); if (id !== 'FIRST CALL') p.band.mode = 'EVOLVE'; return p; }; }")
    for spec in sys.argv[2:]:
        id_, loops, play, *stem = spec.split(':')
        info = js("([id]) => { const p = song(id, 2); return { bpm: p.bpm, roles: p.tracks.map((_, t) => p.band.players[p.band.home[t]]?.role ?? null) }; }", [id_])
        todo = [(None, '')] + ([(t, '-' + r) for t, r in enumerate(info['roles']) if r] if stem else [])
        for t, name in todo:
            r = js("([id, on, loops, stem]) => render(id, on, { loops, stem, end: 'cut' })", [id_, int(play), int(loops), t])
            if 'error' in r and r['error']: print(r); continue
            raw = base64.b64decode(js('() => wav()')); fn = f"{out}/{id_.lower()}-{'deep' if play == '2' else 'simple'}{name.lower()}.wav"; open(fn, 'wb').write(raw)
            w = wave.open(fn); a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, 2).astype(np.float32) / 32768; sr = w.getframerate()
            n = int(sr * 240 / info['bpm'] * 4)
            lv = [20 * np.log10(np.sqrt((a[i:i + n] ** 2).mean()) + 1e-9) for i in range(0, len(a) - n // 2, n)]
            print(id_, play, name or 'MIX', f"{r['ms'] / 1000:.1f}s for {r['seconds']:.0f}s peak {r['peak']:.2f}", ' '.join(f'{x:.1f}' for x in lv), flush=True)
    print('errors', errs); b.close()
httpd.shutdown()
