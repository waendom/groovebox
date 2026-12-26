"""Generate E/F comparisons from two matching renders and the reference corpus."""
import argparse
import base64
import io
import json
from pathlib import Path
import struct
import sys
import numpy as np
from scipy.io import wavfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from listening import comparison, ORDER, SR

CREDIT = ('VocalSet, Wilkins, Seetharaman, Wahl & Pardo (2018). '
          'https://doi.org/10.5281/zenodo.1442513 CC BY 4.0 '
          'https://creativecommons.org/licenses/by/4.0/ '
          'Sustained vowels from f1, m5, m11, f8, m1, m6. '
          'Trimmed, resampled, faded and level-matched. ')
NAMES = ['SOUL F', 'EDGE F', 'SOUL M', 'VELVET M', 'CLEAR M', 'SMOKE M']


def attach(path, credit):
    def chunk(name, data):
        return name + struct.pack('<I', len(data)) + data + bytes(len(data)%2)
    raw = path.read_bytes() + chunk(b'LIST', b'INFO' + chunk(b'ICMT', credit.encode() + bytes(1)))
    path.write_bytes(raw[:4] + struct.pack('<I', len(raw)-8) + raw[8:])


def faded(x, seconds, edge, centre):
    n = round(SR*seconds)
    start = (len(x)-n)//2 if centre else 0
    assert start >= 0 and n <= len(x)
    y = x[start:start+n].copy()
    f = np.sin(np.linspace(0, np.pi/2, round(edge*SR)))**2
    if centre:
        y[:len(f)] *= f
    y[-len(f):] *= f[::-1]
    return y


def demo(out, pool, holds, lines, songs):
    out.mkdir(exist_ok=True, parents=True)
    records = json.loads((pool/'holds.json').read_text())
    long, short, items, names = [], [], [], []
    def read(path):
        return np.fromfile(path, '<f4').astype(float)
    for voice, selected in zip(ORDER, 'iaoeua'):
        for vowel in 'aeiou':
            rec = next(r for r in records if r['voice']==voice and r['register']==0 and r['vowel']==vowel)
            i = rec['i']
            synth = [read(p/f'{i}.f32') for p in holds]
            real = read(pool/f'{i}.real')
            triplet = [faded(x, 1.6, .04, True) for x in [real, *synth]]
            if vowel == selected:
                short.extend(triplet)
                long.extend(faded(x, 4.72, .12, False) for x in synth)
                names.append(rec['source'])
            items.append(dict(voice=NAMES[voice], vowel=vowel.upper(), hz=round(rec['hz'], 1),
                              source=rec['source'], clips=triplet))
    comparison(out/'SINGER-Lang-EF.wav', long, 5)
    path = out/'SINGER-Referenz-EF.wav'
    comparison(path, short, 2)
    attach(path, CREDIT + 'Order per vowel: recording, SINGER E, SINGER F. ' + ', '.join(names))
    assert wavfile.read(path)[1].shape == (36*SR,)
    # One common loudness target for all 90 clips. Keep 48 kHz lossless PCM.
    buf = io.BytesIO()
    comparison(buf, [x for item in items for x in item['clips']], 2)
    buf.seek(0)
    waveforms = iter(np.split(wavfile.read(buf)[1], len(items)*3))
    for item in items:
        item['clips'] = [base64.b64encode(next(waveforms)[:round(1.6*SR)].astype('<i2').tobytes()).decode()
                         for _ in range(3)]
    template = Path(__file__).with_name('compare.html').read_text()
    (out/'SINGER-Hoerlabor-F.html').write_text(template.replace('/*DATA*/[]', json.dumps(items)))
    phrases = []
    for voice in ORDER:
        for folder in lines:
            x = read(folder/f'{voice}_melody.f32')
            assert not x[5*SR:].any()
            phrases.append(x[:5*SR])
    comparison(out/'SINGER-EF.wav', phrases, 5)
    if songs:
        clips = []
        for song in songs:
            sr, x = wavfile.read(song)
            assert sr==SR and x.ndim==2 and x.dtype==np.int16
            clips.append(x/32768.)
        comparison(out/'SINGER-Song-EF.wav', clips, 23)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('out', type=Path)
    p.add_argument('pool', type=Path)
    for flag in ['holds', 'lines', 'songs']:
        p.add_argument('--'+flag, nargs=2, type=Path, required=flag!='songs')
    demo(**vars(p.parse_args()))
