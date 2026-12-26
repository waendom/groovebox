"""trained.py export [ROOT]: the files in trained/ → the four data files the app loads (voice-f, voice-m, g2p-data, singers-data.js)
trained.py check: the same into a folder of its own, compared byte by byte with js/vox/
trained.py pack WORK: what a new training left in its folder (dia/*_m.pkl, model.pkl, cast/env.pkl) → trained/
So a change to the way they are written needs no new training (about three hours)."""
import json, os, pickle, shutil, subprocess, sys, tempfile, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../..')); T = os.path.join(HERE, 'trained'); NAMES = ['voice-f', 'voice-m', 'g2p-data', 'singers-data']
def pack(work):
    rd = lambda f: pickle.load(open(os.path.join(work, f), 'rb')); os.makedirs(T, exist_ok=True)
    for sid, f in ((103, 'mouth-f'), (27, 'mouth-m')): m = rd(f'dia/{sid}_m.pkl'); np.savez_compressed(f'{T}/{f}.npz', about=json.dumps({k: m[k] for k in ('LB', 'SC', 'C', 'EM')}), mu=m['mu'], base=m['base'], **{'P_' + k: v for k, v in m['P'].items()})
    P, labels, test = rd('g2p/model.pkl' if os.path.exists(os.path.join(work, 'g2p/model.pkl')) else 'model.pkl'); np.savez_compressed(f'{T}/letters.npz', about=json.dumps({'labels': labels, 'test': [[t, p] for t, p, _ in test[:600]]}), **{'P_' + k: v for k, v in P.items()})
    np.savez_compressed(f'{T}/cast.npz', **{f'{k}_{i}': x for k, v in rd('cast/env.pkl').items() for i, x in enumerate(v)})
def export(root):
    with tempfile.TemporaryDirectory() as w:
        for d in ('dia', 'cast', 'g2p'): os.makedirs(os.path.join(w, d))
        z = lambda f: np.load(f'{T}/{f}.npz', allow_pickle=False); wr = lambda f, x: pickle.dump(x, open(os.path.join(w, f), 'wb')); env = {**os.environ, 'GROOVEBOX': root}; go = lambda *a: subprocess.run([sys.executable, *a], cwd=w, env=env, check=True)
        for sid, f in ((103, 'mouth-f'), (27, 'mouth-m')): m = z(f); wr(f'dia/{sid}_m.pkl', {**json.loads(str(m['about'])), 'mu': m['mu'], 'base': m['base'], 'P': {k[2:]: m[k] for k in m.files if k.startswith('P_')}}); go(f'{HERE}/exportm.py', str(sid), f'dia/{sid}_m.pkl')
        m = z('letters'); a = json.loads(str(m['about'])); wr('model.pkl', ({k[2:]: m[k] for k in m.files if k.startswith('P_')}, a['labels'], [(t, p, None) for t, p in a['test']])); go(f'{HERE}/g2p/export.py')
        m = z('cast'); wr('cast/env.pkl', {k: (m[k + '_0'], m[k + '_1']) for k in {f[:-2] for f in m.files}}); go(f'{HERE}/singers.py')
if __name__ == '__main__':
    what, *rest = sys.argv[1:] or ['']
    if what == 'pack': pack(rest[0])
    elif what == 'export': export(os.path.abspath(rest[0]) if rest else ROOT)
    elif what == 'check':
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(d + '/js/vox'); export(d); same = {n: open(f'{d}/js/vox/{n}.js', 'rb').read() == open(f'{ROOT}/js/vox/{n}.js', 'rb').read() for n in NAMES}
        print('\n'.join(f"{n}.js: {'byte for byte the same' if s else 'DIFFERENT'}" for n, s in same.items())); sys.exit(0 if all(same.values()) else 1)
    else: sys.exit(__doc__)
