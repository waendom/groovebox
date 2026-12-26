"""Fit movement of relative harmonic levels and phase to adapted VocalSet PCM.
Run pairs.mjs first. Requires only NumPy. Keep all six SINGER identities out of fitting.
"""
import json
import sys
from pathlib import Path
import numpy as np


def partials(x, sr, hz, n):
    # 48 ms analysis with a whole number of periods, within the held vowel.
    periods = round(hz * .048)
    size = round(periods * sr / hz)
    start = round(len(x) * .25)
    positions = np.linspace(start, min(len(x)*.8-size, start+.496*sr), 32).astype(int)
    idx = np.arange(1, n+1)*periods*4
    frames = np.lib.stride_tricks.sliding_window_view(x, size)[positions]
    return np.fft.rfft(frames*np.hanning(size), size*4)[:, idx]


def acoustic(z):
    amp = abs(z)
    a = np.linalg.norm(amp, axis=0)
    db = 20*np.log10(a/np.linalg.norm(a) + 1e-8)
    relative = amp / np.linalg.norm(amp, axis=1, keepdims=True)
    sd = np.std(20*np.log10(relative + 1e-7), axis=0)
    angle = np.angle(z) - np.angle(z[:, :1])*np.arange(1, 1+len(a))
    spread = np.sqrt(2*np.maximum(0, 1-abs(np.exp(1j*angle).mean(0))))
    return np.column_stack((db, sd, spread))


def dataset(folder):
    for m in json.loads((folder/'index.json').read_text()):
        pcm = np.fromfile(folder/f"{m['i']}.pcm", '<i2').astype(float)
        f = m['hz']
        n = m['n']
        x = np.array(m['features'])
        y = acoustic(partials(pcm, f*m['period'], f, n))
        yield m, x, y


def train(x, y):
    rng = np.random.default_rng(744)
    xm, xs, ym, ys = x.mean(0), x.std(0), y.mean(0), y.std(0)
    x, y = (x-xm)/xs, (y-ym)/ys
    hidden = 16
    params = [rng.normal(0, .28, (8, hidden)), np.zeros(hidden),
              rng.normal(0, .2, (hidden, 3)), np.zeros(3)]
    m, v = [[np.zeros_like(p) for p in params] for _ in range(2)]
    w, b, u, c = params
    for t in range(1, 801):
        h = np.tanh(x @ w + b)
        err = np.clip(h @ u + c - y, -1.3, 1.3) / len(x)
        back = (err @ u.T) * (1 - h*h)
        grad = [x.T @ back, back.sum(0), h.T @ err, err.sum(0)]
        for k, p in enumerate(params):
            g = grad[k] + .0007*p
            m[k] = .9*m[k] + .1*g
            v[k] = .999*v[k] + .001*g*g
            p -= .009 * m[k]/(1-.9**t) / (np.sqrt(v[k]/(1-.999**t)) + 1e-8)
    # Fold the standardization into the affine layers.
    return w/xs[:, None], b - (xm/xs) @ w, u*ys, c*ys+ym


def main(folder, output):
    rows = list(dataset(folder))
    train_ids = {m['id'] for m, x, y in rows if m['voice'] < 0}
    assert train_ids == {0, 7, 10, 13, 14, 15}
    def split(fit):
        return np.vstack([np.column_stack((x, y)) for m, x, y in rows if (m['id'] in train_ids) == fit])
    a, b = split(True), split(False)
    x, y = a[:, :8], a[:, 8:].copy()
    y[:, 0] -= x[:, 0]
    w, bias, u, c = train(x, y)
    print('training and evaluation rows', len(a), len(b))
    x, y = b[:, :8], b[:, 8:]
    estimate = np.tanh(x @ w + bias) @ u + c
    estimate[:, 0] += x[:, 0]
    for name, pred in [('direct', x[:, [0,4,5]]), ('network', estimate)]:
        print(name, 'MAE dB, dB, circular spread', np.abs(pred-y).mean(0))
    with output.open('w') as f:
        f.write('// VocalSet, Wilkins et al. (2018), CC BY 4.0. Credits in README.\n')
        f.write('// Rebuild with tools/voice/neural/train.py. Inputs and outputs are scaled into the weights.\n')
        for key, arr in [('W',w),('B',bias),('U',u[:, 0]),('C',c[0])]:
            f.write('export const '+key+' = '+json.dumps(arr.round(7).tolist())+';\n')


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:]))
