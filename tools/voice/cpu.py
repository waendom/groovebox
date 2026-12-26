"""cpu.py [ROOT]: what SINGER costs: per cent of real time for each further track in an offline render in Chrome (best of three),
a low and a high voice, SUPERSAW beside it, and the time to prepare 32 syllables. ROOT: another checkout to measure."""
import os, sys
ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); sys.path.insert(0, ROOT + '/tests')
from run import CHROME, serve
import singer
from playwright.sync_api import sync_playwright
JS = """async () => { const D = await import('/js/state/presets.js'), out = [], notes = [[0, 52], [4, 55], [8, 59], [12, 57]];
  const time = async (make, tracks, p = {}) => { const q = V.song('Take me home tonight.', { mode: 2, vib: 128, drift: 128, ...p }, notes); if (make) q.instruments[0] = make(); for (let t = 1; t < tracks; t++) q.song[0][t] = 0; q.chains[0] = q.chains[0].map(() => ({ p: 0, t: 0 })); let best = 1e9, len = 0; for (let r = 0; r < 3; r++) { const a = performance.now(), x = await V.sound(q); best = Math.min(best, performance.now() - a); len = x.length / 48; } return 100 * best / len; };
  for (const [name, make, p] of [['SINGER low', null, { voice: 5 }], ['SINGER high', null, { voice: 0 }], ['SUPERSAW', () => D.synthPreset('SUPERSAW')]]) { const a = await time(make, 1, p), b = await time(make, 4, p); out.push(`${name}: ${((b - a) / 3).toFixed(2)} % a track`); }
  const o = V.song('Under the midnight sky. Let the rhythm carry me. The world keeps moving, even when I stand still. Through the rain and through the fire.', { mode: 2, voice: 0 }, [[0, 52]]).instruments[0], t = performance.now(), w = await V.P.prepareSinger(o); out.push(`preparing ${w.syl.length} syllables: ${Math.round(performance.now() - t)} ms`); return out; }"""
httpd, base = serve()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME); page = b.new_page(); page.goto(f'{base}/index.html?demo&test#song'); page.wait_for_selector("html[data-ready='true']"); page.evaluate(singer.HELP); print('\n'.join(page.evaluate(JS))); b.close()
httpd.shutdown()
