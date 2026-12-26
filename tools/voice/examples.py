"""examples.py DIR [section …]: renders the sections of testsong.mjs with the app's own export and writes them as WAV files."""
import base64, os, sys, wave
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); sys.path.insert(0, os.path.join(ROOT, 'tests'))
from run import CHROME, serve
from playwright.sync_api import sync_playwright
JS = """async (want) => { const { build } = await import('/tools/voice/testsong.mjs'), { renderAudio } = await import('/js/audio/render.js'), { project, sections } = build(), out = [];
  for (const s of sections) { if (want.length && !want.includes(s.name)) continue; const p = JSON.parse(JSON.stringify(project)); p.song = p.song.slice(...s.rows).concat(p.song.slice(-32)); const r = await renderAudio(p, { sampleRate: 48000 }); if (r.error) throw Error(r.error);
    const [l, q] = r.channels, x = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { x[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; x[2 * i + 1] = Math.max(-1, Math.min(1, (q ?? l)[i])) * 32767; } const b = new Uint8Array(x.buffer); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); out.push([s.name, btoa(t)]); }
  return out; }"""
if __name__ == '__main__':
    folder, want = sys.argv[1], sys.argv[2:]; os.makedirs(folder, exist_ok=True); httpd, base = serve()
    with sync_playwright() as pw:
        page = pw.chromium.launch(executable_path=CHROME).new_page(); page.goto(f'{base}/index.html?demo&test'); page.wait_for_selector("html[data-ready='true']")
        for name, data in page.evaluate(JS, want):
            with wave.open(os.path.join(folder, name + '.wav'), 'wb') as w: w.setparams((2, 2, 48000, 0, 'NONE', '')); w.writeframes(base64.b64decode(data))
            print(name, len(data) * 3 // 4 // 4 / 48000, 's')
    httpd.shutdown()
