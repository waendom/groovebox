"""refset.py OUT OLD NEW: two folders of refset.mjs → WAV files (24 bit, every item at -26 LUFS, low enough that no peak has to be held back, nothing else changed) and measures.
OUT/<voice>_<old|new>.wav: all items of a voice; OUT/ab_<voice>.wav: old and new in turn; OUT/measures.txt"""
import os, sys, wave, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'acoustic')]
from loud import lufs
from met import steady
from scipy.signal import stft
SR = 48000; NAMES = ['SOUL F', 'EDGE F', 'SOUL M', 'VELVET M', 'CLEAR M', 'SMOKE M']; HOME = [60, 62, 50, 47, 52, 45]
ITEMS = 'vowels voiced unvoiced plosives soft loud sad angry fast slow low high melody'.split()
def wav(f, x):
    d = (np.clip(x, -1, 1) * 8388607).astype('<i4'); w = wave.open(f, 'wb'); w.setparams((1, 3, SR, 0, 'NONE', '')); w.writeframes(np.frombuffer(d.tobytes(), np.uint8).reshape(-1, 4)[:, :3].tobytes()); w.close()
rd = lambda d, s, i: np.fromfile(f'{d}/{s}_{i}.f32', np.float32).astype(float)
def even(x):
    y = x * 10 ** ((-26 - lufs(x)) / 20); assert np.abs(y).max() < 1, 'too loud for an even comparison'
    return y
def bands(x, e): F, _, Z = stft(x, SR, nperseg=2048); p = (abs(Z) ** 2).sum(1); t = p[F < 20000].sum(); return [10 * np.log10(p[(F >= a) & (F < b)].sum() / t + 1e-9) for a, b in e]
def measures(d, s):
    v = rd(d, s, 'vowels'); r = [steady(v, near=440 * 2 ** ((HOME[s] - 69) / 12), a=.45 + 1.3 * k, b=1.25 + 1.3 * k) for k in range(3)]; r = [q for q in r if q]
    m = rd(d, s, 'melody'); F, _, Z = stft(m, SR, nperseg=4096); p = 10 * np.log10((abs(Z) ** 2).mean(1) + 1e-20); o = (F > 200) & (F < 5000); sib = rd(d, s, 'unvoiced'); lev = [lufs(rd(d, s, i)) for i in ITEMS]
    return dict(hnr=np.median([q['hnr'] for q in r], 0), cpp=np.median([q['cpp'] for q in r]), tilt=np.polyfit(np.log2(F[o]), p[o], 1)[0], dc=100 * abs(m.mean()) / np.sqrt((m ** 2).mean()), crest=20 * np.log10(np.abs(m).max() / np.sqrt((m ** 2).mean())), top=bands(m, [(11000, 20000)])[0], sib=bands(sib, [(5000, 10000)])[0], soft=lev[ITEMS.index('soft')], loud=lev[ITEMS.index('loud')], mel=lufs(m))
def make(out, old, new):
    os.makedirs(out, exist_ok=True); gap = np.zeros(int(.25 * SR)); T = ['voice          tone over hiss in held vowels, dB: 0-1 1-2 2-4 4-8 8-11 11-16 kHz | cepstral peak | tilt dB/oct | offset % | crest dB | above 11 kHz dB | s 5-10 kHz dB | loudness soft / melody / loud']
    for s, n in enumerate(NAMES):
        f = n.replace(' ', '_'); A = {k: [even(rd(d, s, i)) for i in ITEMS] for k, d in (('old', old), ('new', new))}
        for k in A: wav(f'{out}/{f}_{k}.wav', np.concatenate([y for x in A[k] for y in (x, gap)]))
        wav(f'{out}/ab_{f}.wav', np.concatenate([y for a, b in zip(A['old'], A['new']) for y in (a, gap, b, gap, gap)]))
        for k, d in (('old', old), ('new', new)): m = measures(d, s); T.append(f"{n:9s}{k:4s} {' '.join(f'{q:5.1f}' for q in m['hnr'])} | {m['cpp']:4.1f} | {m['tilt']:5.1f} | {m['dc']:4.1f} | {m['crest']:4.1f} | {m['top']:5.1f} | {m['sib']:5.1f} | {m['soft']:5.1f} / {m['mel']:5.1f} / {m['loud']:5.1f}")
    open(f'{out}/measures.txt', 'w').write('\n'.join(T) + '\n'); print('\n'.join(T))
if __name__ == '__main__': make(*sys.argv[1:4])
