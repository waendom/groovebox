"""Measure the output of the renderer against adapted PCM on the same note."""
from pathlib import Path
import sys
import numpy as np
from train import dataset, partials, acoustic


def score(folder):
    rows = []
    for m, features, measured in dataset(folder):
        if m['voice'] < 0:
            continue
        hz = m['hz']
        x = np.fromfile(folder/f"{m['i']}.f32", '<f4').astype(float)
        y = acoustic(partials(x, 48000, hz, m['n']))
        # Use the same mask on every variant. Exclude very weak partials
        # and the upper band beyond the 4.8 kHz correction range.
        keep = (measured[:,0] > -36) & ((np.arange(m['n'])+1)*hz <= 4800)
        err = abs(y[keep]-measured[keep])
        rows.append(np.r_[m['voice'], err.mean(0), measured[keep].mean(0), y[keep].mean(0)])
    z = np.array(rows)
    print(folder, 'n', len(rows),'MAE level, movement (dB), phase spread', z.mean(0)[1:4].round(3))
    print('    real',z.mean(0)[4:7].round(3),'model',z.mean(0)[7:].round(3))
    for i in range(6):
        print(i, z[z[:,0]==i].mean(0)[1:4].round(3))


if __name__ == '__main__':
    for folder in sys.argv[1:]:
        score(Path(folder))
