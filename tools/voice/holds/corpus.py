"""Segment sustained phonations, one per nominal pitch. Exclude note boundaries."""
import sys, json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
from scipy.ndimage import binary_closing, label
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fast import f0fast

CAST = ['f1','f8','m1','m5','m6','m11']
VOWELS = 'aeiou'
SR = 48000


def load(path):
    sr, x = wavfile.read(path)
    assert x.ndim == 1
    x = x.astype(float)
    g = np.gcd(sr, SR)
    return resample_poly(x / abs(x).max(), SR // g, sr // g)


def segments(x, singer, vowel, source):
    f, q = f0fast(resample_poly(x,1,2), 24000, 240, 65, 900)
    level = np.sqrt(np.mean(x[:len(x)//480*480].reshape(-1,480)**2, axis=1))
    ok = (q[:-1]>.62) & (level>np.percentile(level,90)*.018)
    f = f[:-1]
    if singer == 'martin':
        if not ok.any(): return
        notes = [np.median(f[ok])]
    else:
        notes = [131,262,350] if singer[0]=='m' else [262,524,699]
    for k,note in enumerate(notes):
        # Within two semitones of the nominal pitch, allowing short detector gaps.
        mask = ok & (abs(12*np.log2(np.maximum(1,f)/note)) < 2)
        if mask.any(): mask &= level > .17 * np.percentile(level[mask], 90)
        groups, num = label(binary_closing(mask, iterations=4))
        if not num: continue
        take = np.flatnonzero(groups==np.bincount(groups)[1:].argmax()+1)
        if len(take)<55: continue
        a,b = int(take[0]),int(take[-1])
        mid = take[len(take)//5:-len(take)//5]
        hz = np.median(f[mid[mask[mid]]])
        if not np.isfinite(hz) or mask[take].mean()<.85: continue
        yield dict(singer=singer, vowel=vowel, hz=round(float(hz),3), register=k,
                    source=source, start=a, end=b, voice=CAST.index(singer) if singer in CAST else -1)


def collect(bank, other, out):
    out.mkdir(exist_ok=True,parents=True)
    records = []
    for path in sorted(bank.glob('*.wav')) + sorted(other.glob('*/exports/mono/*.wav')):
        raw = path.stem.split('_')
        if path.parent==bank: singer,vowel = raw[0],raw[-1]
        else:
            singer = 'martin'
            vowel = path.stem.split('-')[1] if path.name.startswith('_') else 'a'
        x = load(path)
        for rec in segments(x, singer, vowel, path.name):
            rec['i'] = len(records)
            x[480*rec['start']:480*rec['end']].astype('<f4').tofile(out/f"{rec['i']}.real")
            records.append(rec)
    (out/'holds.json').write_text(json.dumps(records,indent=1))
    for group in [CAST, sorted(set(q['singer'] for q in records)-set(CAST)-{'martin'}), ['martin']]:
        rows = [q for q in records if q['singer'] in group]
        print(group, len(rows), 'total seconds',sum(q['end']-q['start'] for q in rows)/100)


if __name__ == '__main__':
    collect(*map(Path,sys.argv[1:]))
