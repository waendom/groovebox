"""recordings.py OUT [--old REF] [--new REF] [--only lines|song] [--record]
Makes every reference recording of SINGER that was handed out on 26.12.2026 again, from fixed texts, notes and seeds:
  OUT/first/   the first set, of the engine before its second round (REF old): 1_vorher_nachher.mp3 … 6_im_song.mp3
  OUT/studio/  the second set, before and after: studio_1 … studio_4 (MP3) and the spectrum
  OUT/wav_alt, OUT/wav_neu   lossless: every voice alone (24 bit, -26 LUFS a line) and the sections of the test song (as exported)
  OUT/ab       every line old, then new, voice by voice; OUT/measures.txt
Then it says how what came out compares with tools/voice/reference.json (--record writes that file instead: only after a
change of sound that was wanted). REF: any commit; without --new the files as they are here. About four minutes on two cores.
Needs Node 22, Chrome (CHROME=its path), ffmpeg, and Python with what requirements.txt names."""
import argparse, glob, hashlib, json, os, shutil, subprocess, sys, tempfile, wave, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../..')); sys.path[:0] = [HERE, os.path.join(HERE, 'acoustic')]
import examples, refset
from loud import lufs
from refset import ITEMS, NAMES, SR, even, rd, wav
OLD = '33d8585'  # the voice before its second round
FIRST = {'1_vorher_nachher': ['vocoder'], '2_sechs_stimmen': ['voices'], '3_silben_halten_und_fantasiewoerter': ['legato', 'words'], '4_sprechen_und_rap': ['speech', 'rap'], '5_sechs_stimmungen': ['moods'], '6_im_song': ['song']}
STUDIO = {'studio_3_sechs_stimmen_neu': ['voices'], 'studio_4_sprechen_und_stimmungen_neu': ['speech', 'moods']}

def state(ref, tmp):
    """a commit as a folder of its own; nothing in this checkout changes"""
    if not ref: return ROOT
    d = os.path.join(tmp, ref); os.makedirs(d); a = subprocess.run(['git', '-C', ROOT, 'archive', ref], capture_output=True, check=True).stdout; subprocess.run(['tar', 'x', '-C', d], input=a, check=True); return d
def stereo(f):
    with wave.open(f) as w: return np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(float) / 32768
def mp3(x, f, rate):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.ndim), '-i', '-', '-b:a', rate, f], input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)
def spectrum(old, new, f):
    from PIL import Image, ImageDraw, ImageFont
    from scipy.signal import stft
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 26)
    except OSError: font = ImageFont.load_default(26)
    W, H = 1400, 430; o = Image.new('RGB', (W + 110, 2 * (H + 70) + 20), 'white'); d = ImageDraw.Draw(o)
    for k, (t, x) in enumerate((('Vorher: SOUL F, „Take me somewhere I have never been“', old), ('Nachher: gleiche Noten, gleicher Zufall, gleiche Lautheit', new))):
        _, _, Z = stft(x, SR, nperseg=2048, noverlap=2048 - 160); q = np.clip((20 * np.log10(abs(Z) + 1e-8) + 115) / 72, 0, 1); top = int(20000 / SR * 2048); y = k * (H + 70) + 50
        o.paste(Image.fromarray((255 * (1 - q[:top][::-1])).astype(np.uint8)).resize((W, H), Image.LANCZOS), (100, y)); d.text((100, y - 40), t, font=font, fill='black')
        for hz in (0, 5, 10, 15, 20): yy = y + H - H * hz / 20; d.line((92, yy, 100, yy), fill='black', width=2); d.text((10, yy - 14 if hz < 20 else yy - 4), f'{hz} k' if hz else '0', font=font, fill='black')
    o.save(f)

def lines(out, work, roots):
    """every voice alone: 13 lines × 6 voices × 2 states"""
    jobs = [subprocess.Popen(['node', os.path.join(HERE, 'refset.mjs'), r, os.path.join(work, k)]) for k, r in roots.items()]
    if any([j.wait() for j in jobs]): sys.exit('refset.mjs failed')
    old, new = (os.path.join(work, k) for k in roots); tmp = os.path.join(work, 'wav'); refset.make(tmp, old, new); shutil.copy(os.path.join(tmp, 'measures.txt'), out); os.makedirs(os.path.join(out, 'ab'), exist_ok=True)
    for f in glob.glob(os.path.join(tmp, 'ab_*.wav')): shutil.copy(f, os.path.join(out, 'ab'))
    for k, d in (('old', 'wav_alt'), ('new', 'wav_neu')):
        os.makedirs(os.path.join(out, d, 'stimmen_einzeln'), exist_ok=True)
        for n in NAMES: f = n.replace(' ', '_'); shutil.copy(f'{tmp}/{f}_{k}.wav', os.path.join(out, d, 'stimmen_einzeln', f + '.wav'))
    P = [even(rd(d, s, i)) for s in range(6) for i in ('melody', 'fast') for d in (old, new)]; g = min(1.6, .95 / max(abs(x).max() for x in P)); L = []
    for n, x in enumerate(P): L += [x * g, np.zeros(int(.35 * SR))] + ([np.zeros(int(.6 * SR))] if n % 4 == 3 else [])
    mp3(np.concatenate(L), os.path.join(out, 'studio', 'studio_1_vorher_nachher_solo.mp3'), '256k'); spectrum(even(rd(old, 0, 'melody')), even(rd(new, 0, 'melody')), os.path.join(out, 'studio', 'spektrum_vorher_nachher.png'))
    return {f'{k}/{s}_{i}': hashlib.sha256(open(os.path.join(work, k, f'{s}_{i}.f32'), 'rb').read()).hexdigest()[:16] for k in roots for s in range(6) for i in ITEMS}

def song(out, roots):
    """the test song in the app's own export"""
    D = {k: os.path.join(out, d, 'testsong') for k, d in (('old', 'wav_alt'), ('new', 'wav_neu'))}; R = {}
    for k, r in roots.items():
        examples.render(D[k], ['voices', 'legato', 'speech', 'rap', 'moods', 'words', 'song'] + (['vocoder'] if k == 'old' else []), r)
        for f in sorted(glob.glob(D[k] + '/*.wav')): x = stereo(f); R[f'{k}/{os.path.basename(f)[:-4]}'] = [hashlib.sha256((x * 32768).astype('<i2').tobytes()).hexdigest()[:16], len(x), round(float(lufs(x.mean(1))), 2), round(float(20 * np.log10(abs(x).max())), 2)]
    join = lambda k, names: np.concatenate([stereo(f'{D[k]}/{n}.wav') for n in names]); os.makedirs(os.path.join(out, 'first'), exist_ok=True)
    for f, names in FIRST.items(): mp3(join('old', names), os.path.join(out, 'first', f + '.mp3'), '192k')
    for f, names in STUDIO.items(): mp3(join('new', names), os.path.join(out, 'studio', f + '.mp3'), '256k')
    T = []
    for k in D: y = stereo(D[k] + '/song.wav'); y = y * 10 ** ((-18 - lufs(y.mean(1))) / 20); T += [y * min(1, .97 / abs(y).max()), np.zeros((int(.8 * SR), 2))]
    mp3(np.concatenate(T), os.path.join(out, 'studio', 'studio_2_vorher_nachher_im_song.mp3'), '256k'); return R

def compare(got, want):
    """bit for bit, or else how far away; True when all is as it was"""
    fine = True
    if 'lines' in got: off = [k for k, h in got['lines'].items() if want['lines'].get(k) != h]; print(f"lines: {len(got['lines']) - len(off)} of {len(got['lines'])} bit for bit the same" + (f"; not: {', '.join(off)}" if off else '')); fine &= not off
    for k, v in got.get('song', {}).items():
        w = want['song'].get(k); near = w and w[1] == v[1] and max(abs(w[2] - v[2]), abs(w[3] - v[3])) <= .02; fine &= bool(near)
        print(f"song {k}: " + ('bit for bit the same' if w and w[0] == v[0] else 'the same but for rounding (length, loudness and peak agree)' if near else f'NOT the same: {v[1:]} instead of {w and w[1:]}'))
    return fine

if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument('out'); a.add_argument('--old', default=OLD); a.add_argument('--new'); a.add_argument('--only', choices=['lines', 'song']); a.add_argument('--record', action='store_true'); a = a.parse_args()
    out = os.path.abspath(a.out); os.makedirs(os.path.join(out, 'studio'), exist_ok=True); got = {}
    with tempfile.TemporaryDirectory() as tmp:
        roots = {'old': state(a.old, tmp), 'new': state(a.new, tmp)}; work = os.path.join(tmp, 'lines')
        if a.only != 'song': got['lines'] = lines(out, work, roots)
        if a.only != 'lines': got['song'] = song(out, roots)
    f = os.path.join(HERE, 'reference.json')
    if a.record: want = json.load(open(f)) if os.path.exists(f) else {}; json.dump({**want, **got}, open(f, 'w'), indent=0); print('written:', f)
    else: sys.exit(0 if compare(got, json.load(open(f))) else 1)
