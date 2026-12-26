"""Make the SINGER listening comparisons.
python3 tools/voice/listening.py OUT [--song] [--previous D_CHECKOUT]
Only the song needs a browser. Supply CHROME if it isn't on the default path.
"""
import argparse
import json
import struct
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile

from loud import lufs

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SR = 48000
ORDER = (0, 3, 5, 1, 2, 4)


def level(x):
    return lufs(x if x.ndim == 1 else x.mean(axis=1))


def comparison(path, clips, seconds):
    """Match the active clips before adding the same space to every slot."""
    target = min(-20, min(level(x) - 20 * np.log10(abs(x).max()) - 1.6 for x in clips))
    slots = []
    for x in clips:
        y = x * 10 ** ((target - level(x)) / 20)
        assert np.isfinite(y).all() and abs(y).max() < .96 and len(y) <= seconds * SR
        slot = np.zeros((seconds * SR,) + y.shape[1:])
        slot[:len(y)] = y
        slots.append(slot)
    wavfile.write(path, SR, np.round(np.concatenate(slots) * 32767).astype('<i2'))
    rate, pcm = wavfile.read(path)
    assert rate == SR
    levels = [level(slot[:len(x)] / 32768.) for slot, x in zip(np.split(pcm, len(clips)), clips)]
    assert np.ptp(levels) < .02
    print(path, len(pcm) / SR, 's, target', round(target, 2), 'LUFS')


def dominant(x):
    """Share of energy in the strongest 70 Hz band centred at 70–950 Hz."""
    windows = np.lib.stride_tricks.sliding_window_view(x, 4800)[::960]
    power = abs(np.fft.rfft(windows * np.hanning(4800))) ** 2
    energy = power.sum(axis=1)
    active = energy > energy.max() * .07
    bands = np.lib.stride_tricks.sliding_window_view(power[:, 4:99], 7, axis=1)
    return bands.sum(axis=2).max(axis=1)[active] / energy[active]


def comparison_lines(out, d, e, bypass):
    out.mkdir(parents=True, exist_ok=True)

    def clip(directory, voice):
        x = np.fromfile(directory / f'{voice}_melody.f32', np.float32).astype(float)
        assert not x[5 * SR:].any()
        return x[:5 * SR]

    for name, first in [('SINGER-DE.wav', d), ('SINGER-Netztest.wav', bypass)]:
        comparison(out / name, [clip(p, i) for i in ORDER for p in (first, e)], 5)
    for label, p in [('D', d), ('E', e)]:
        shares = np.concatenate([dominant(clip(p, i)) for i in ORDER])
        print(label, 'mean %.1f%%, windows over 60%%: %.1f%%' %
              (100 * shares.mean(), 100 * (shares > .6).mean()))


def song_comparison(out, before, current):
    clips = []
    for path in (before, current):
        rate, x = wavfile.read(path)
        assert rate == SR and x.dtype == np.int16 and x.ndim == 2
        clips.append(x / 32768.)
    comparison(out / 'SINGER-Song-DE.wav', clips, 23)


def vowel_comparison(out, d, e):
    """Fixed notes, trimmed equally. The bank's period is in samples."""
    from scipy.signal import resample
    index = json.loads((e / 'index.json').read_text())
    clips = []
    size = int(SR * .86)
    fade = np.sin(np.linspace(0, np.pi/2, 960))**2
    for voice in ORDER:
        for vowel in (0, 2, 3):
            m = next(z for z in index if z['voice']==voice and z['v']==vowel and z['r']==0)
            i = m['i']
            x = np.fromfile(e / f'{i}.pcm', '<i2').astype(float)
            real = resample(x, round(SR * m['count'] / m['hz']))
            for signal in [real] + [np.fromfile(p / f'{i}.f32', '<f4').astype(float) for p in (d, e)]:
                a = (len(signal)-size)//2
                assert a >= 0
                clip = signal[a:a+size].copy()
                clip[:len(fade)] *= fade
                clip[-len(fade):] *= fade[::-1]
                clips.append(clip)
    path = out / 'SINGER-Referenz-DE.wav'
    comparison(path, clips, 1)
    # Include the attribution with the WAV so it survives a standalone download.
    credit = ('VocalSet, Wilkins, Seetharaman, Wahl & Pardo (2018). '
              'https://doi.org/10.5281/zenodo.1442513 CC BY 4.0 '
              'https://creativecommons.org/licenses/by/4.0/ '
              'Adapted f1, m5, m11, f8, m1, m6 vowel excerpts from vocal-grains.js, '
              'trimmed, pitch-registered, resampled, faded and level-matched. '
              'Order per vowel: recorded excerpt, SINGER D, SINGER E.').encode() + bytes(1)
    def chunk(name, data):
        return name + struct.pack('<I', len(data)) + data + bytes(len(data)%2)
    raw = path.read_bytes() + chunk(b'LIST', b'INFO' + chunk(b'ICMT', credit))
    path.write_bytes(raw[:4] + struct.pack('<I', len(raw)-8) + raw[8:])
    assert wavfile.read(path)[1].shape == (len(clips)*SR,)


def render(out, tmp, song, previous):
    if not previous:
        from recordings import state
        previous = Path(state('1f08e2f', tmp))
    d, e, bypass = tmp / 'D', tmp / 'E', tmp / 'direct'
    for repo, folder in [(previous.resolve(), d), (ROOT, e)]:
        subprocess.run(['node', HERE / 'refset.mjs', repo, folder], check=True)
        subprocess.run(['node', HERE / 'neural/pairs.mjs', repo, folder], check=True)
        if song:
            import examples
            examples.render(str(folder), ['song'], str(repo))
    subprocess.run(['node', HERE / 'neural/bypass.mjs', bypass], check=True)
    comparison_lines(out, d, e, bypass)
    vowel_comparison(out, d, e)
    if song:
        song_comparison(out, d / 'song.wav', e / 'song.wav')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    parser.add_argument('--song', action='store_true')
    parser.add_argument('--previous', type=Path, help='Checkout of D if commit 1f08e2f is unavailable')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        render(args.out, Path(tmp), args.song, args.previous)
