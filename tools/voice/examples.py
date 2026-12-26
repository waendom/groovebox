"""examples.py DIR [section …]: renders the sections of testsong.mjs with the app's own export and writes them as WAV files.
The app's reverb is noise from Math.random; here it starts from the same number every time, so the same state gives the same file."""
import base64, os, sys, wave
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../..')); sys.path.insert(0, os.path.join(ROOT, 'tests'))
import run
from playwright.sync_api import sync_playwright
JS = """async (want) => { const T = await import('/tools/voice/testsong.mjs'), { renderAudio } = await import('/js/audio/render.js'), out = [];
  for (const { project, sections } of [T.build(), T.compare()]) for (const s of sections) { if (want.length ? !want.includes(s.name) : s.name === 'vocoder') continue;
    { let q = 1; Math.random = () => (q = (q * 48271) % 2147483647) / 2147483647; }
    const p = JSON.parse(JSON.stringify(project)); p.song = p.song.slice(...s.rows).concat(p.song.slice(-32)); const r = await renderAudio(p, { sampleRate: 48000 }); if (r.error) throw Error(r.error);
    const [l, q] = r.channels, x = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { x[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; x[2 * i + 1] = Math.max(-1, Math.min(1, (q ?? l)[i])) * 32767; } const b = new Uint8Array(x.buffer); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); out.push([s.name, btoa(t)]); }
  return out; }"""
def render(folder, want=(), root=ROOT):
    """root: another state of the repository to render; the song is always the one beside this file"""
    os.makedirs(folder, exist_ok=True); mine, run.ROOT = run.ROOT, root; httpd, base = run.serve()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=run.CHROME); page = browser.new_page()
        page.route('**/tools/voice/testsong.mjs', lambda r: r.fulfill(path=os.path.join(HERE, 'testsong.mjs'), content_type='text/javascript'))
        page.goto(f'{base}/index.html?demo&test'); page.wait_for_selector("html[data-ready='true']")
        for name, data in page.evaluate(JS, list(want)):
            with wave.open(os.path.join(folder, name + '.wav'), 'wb') as w: w.setparams((2, 2, 48000, 0, 'NONE', '')); w.writeframes(base64.b64decode(data))
            print(name, round(len(data) * 3 // 4 / 4 / 48000, 2), 's', flush=True)
        browser.close()
    httpd.shutdown(); run.ROOT = mine
if __name__ == '__main__': render(sys.argv[1], sys.argv[2:])
