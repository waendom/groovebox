#!/usr/bin/env python3
"""Runs the tests of the groovebox: side by side, and only the parts a change can have touched.

  python3 tests/check.py              the parts whose files differ from origin/main (what a push would release)
  python3 tests/check.py --all        every part
  python3 tests/check.py --list       what would run, and why
  python3 tests/check.py tour band    just these parts
  python3 tests/check.py --stress     with the stress test (it measures the machine; on a phone: PROJECT > SELF TEST)
  python3 tests/check.py --update-baseline   the sound parts, and store their fingerprints in tests/baseline.json
  python3 tests/check.py --json out.json     also write all results as JSON

(python3 tests/run.py does the same.) A part is a process of its own: one that crashes is one failure, the others go on.
What passed is remembered by the content of the files it depends on, so after a fix only the parts it touches run again.
A part that fails beside others runs once more alone; if it passes then, it is reported as unsteady, not as fine.
"""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile, threading, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PASSED = os.path.join(tempfile.gettempdir(), 'groovebox-passed.json')
APP = ['index.html', 'css', 'js', 'assets']                          # anything the page loads
PAGES = ('js/screens/', 'js/ui/', 'js/input/', 'js/main.js')         # what no render goes through
SOUND = 'sound'                                                      # js/audio, sequencer, ensemble and what they and suite.js reach
SUITE = ['tests/suite.js', 'tests/index.html', 'tests/baseline.json']
RUN = ['tests/run.py']
# steps of suite.js that look at pages; all others only render (measured with Chrome's coverage, 24.12.2026)
PAGE_STEPS = ['hintTests', 'mapTest', 'toolsTest', 'turingTest', 'sampleEditTest', 'demoCoverageTest']
ALONE = 99
MODEL_STEPS = ['acousticModelsTest', 'acousticTest', 'clickTests', 'instruments', 'songTest']


def suite_steps():
    with open(os.path.join(HERE, 'suite.js')) as f:
        return [n.strip() for n in re.search(r'const steps = \[(.*?)\];', f.read(), re.S).group(1).split(',') if n.strip()]


# name: (what runs, seconds it takes about, files it depends on, share of a processor core)
def parts():
    rest = [n for n in suite_steps() if n not in PAGE_STEPS + MODEL_STEPS]
    out = {
        'sound-models': (('suite', MODEL_STEPS), 40, [SOUND, *SUITE], 1),
        'sound-songs': (('suite', rest), 50, [SOUND, *SUITE], 1),
        'pages-text': (('suite', PAGE_STEPS), 4, APP + SUITE, 1),
        'app': (('run', 'app_checks'), 50, APP + RUN, .7),
        'app-more': (('run', 'app_more_checks'), 50, APP + RUN, .7),
        'tour': (('run', 'tour_checks'), 53, APP + RUN, .3),
        'formats': (('run', 'margin_checks', 'wide_checks'), 25, APP + RUN, .7),
        'storage': (('run', 'storage_checks'), 19, APP + RUN, .3),
        'pixel': (('pixel',), 5, APP + RUN, .5),
        'band': (('module', 'band', 'band_checks'), 26, APP + ['tests/band.py'], .7),
        'drums': (('module', 'drums', 'drum_checks'), 20, APP + ['tests/drums.py'], 1),
        'drums-song': (('module', 'drums', 'song_checks'), 18, [SOUND, 'tests/drums.py'], 1),
        'grain': (('module', 'grain', 'grain_checks'), 20, [SOUND, 'js/screens/instrument.js', 'tests/grain.py'], 1),
        'mixer': (('module', 'mixer', 'mixer_checks'), 25, [SOUND, 'js/screens/groups.js', 'js/screens/fx.js', 'js/main.js', 'tests/mixer.py'], 1),
        'singer': (('module', 'singer', 'singer_checks'), 40, APP + ['tests/singer.py'], .9),
        'front': (('module', 'front', 'front_checks'), 40, APP + ['tests/front.py'], .9),
        'long': (('module', 'long', 'long_checks'), 25, APP + ['tests/long.py'], .8),
        'history': (('module', 'history', 'history_checks'), 60, APP + ['tests/history.py'], .8),
        'project': (('module', 'project', 'project_checks'), 25, APP + ['tests/project.py'], .8),
        'bandaudio': (('script', 'bandaudio.py'), 95, ['js/ensemble', 'js/sequencer', 'js/audio/render.js', 'js/audio/engine.js', *[f'js/state/{x}.js' for x in ('band', 'chords', 'lanes', 'phrases', 'rhythm', 'turing')], 'tests/bandaudio.py'], 1),  # who plays when, live and in a file
        # these go by a real clock: alone
        'clock': (('run', 'clock_checks'), 14, APP + RUN, ALONE),
        'device': (('device',), 20, [SOUND, *SUITE, 'tests/device.js'], ALONE),
    }
    # (sequencer.py records knobs live)
    for n, s, load in [('foundation', 11, .7), ('gamepad', 7, .7), ('sequencer', 17, ALONE)]:
        out[n] = (('script', n + '.py'), s, APP + [f'tests/{n}.py'], load)
    slow = {'drums-node': 50, 'vox-node': 27, 'voxsound-node': 12, 'diction-node': 16, 'acoustic-node': 15, 'vocal-node': 8, 'ensemble-node': 6, 'story-node': 7, 'learn-node': 6}
    for f in sorted(os.listdir(HERE)):
        if f.endswith('-node.mjs'):
            n = f[:-4]
            out[n] = (('script', f), slow.get(n, 2), None, 1)  # None: exactly the files it imports
    return out


def reached(path, seen=None, without=()):
    """A file and every file of the repository it names, and these name (imports, workers, data); not through `without`."""
    seen = set() if seen is None else seen
    rel = os.path.relpath(path, ROOT)
    if rel in seen or rel.startswith(without or ('\0',)):
        return seen
    seen.add(rel)
    if path.endswith(('.js', '.mjs')):
        with open(path, encoding='utf-8') as f:
            for name in re.findall(r"""['"`]([\w./-]+\.(?:mjs|js|json|css|html|bin|f32))""", f.read()):
                for base in (os.path.dirname(path), ROOT):
                    p = os.path.normpath(os.path.join(base, name))
                    if os.path.isfile(p) and p.startswith(ROOT + os.sep):
                        reached(p, seen, without)
                        break
    return seen


def files_of(name, spec):
    if spec[2] is None:
        return sorted(reached(os.path.join(HERE, name + '.mjs')))
    out = []
    for x in spec[2]:
        if x == SOUND:
            seen = reached(os.path.join(HERE, 'suite.js'), without=PAGES)
            for f in files_of('', (0, 0, ['js/audio', 'js/sequencer', 'js/ensemble'])):
                reached(os.path.join(ROOT, f), seen, PAGES)
            out += [f for f in seen if f.startswith('js/')]
            continue
        p = os.path.join(ROOT, x)
        if os.path.isfile(p):
            out.append(x)
        for d, _, fs in os.walk(p):
            out += [os.path.relpath(os.path.join(d, f), ROOT) for f in fs if not f.endswith(('.md', '.pyc'))]
    return sorted(out)


def digest(files, cache={}):
    h = hashlib.sha1()
    for f in files:
        if f not in cache:
            with open(os.path.join(ROOT, f), 'rb') as fh:
                cache[f] = hashlib.sha1(fh.read()).hexdigest()
        h.update(f'{f} {cache[f]}\n'.encode())
    return h.hexdigest()


def changed():
    """Files that differ from origin/main (committed or not), or None when git cannot say: then everything counts."""
    git = lambda *a: subprocess.run(['git', *a], cwd=ROOT, capture_output=True, text=True)
    d, u = git('diff', '--name-only', 'origin/main'), git('ls-files', '--others', '--exclude-standard')
    return None if d.returncode or u.returncode else set(d.stdout.split('\n') + u.stdout.split('\n')) - {''}


# ---------- one part, in a process of its own ----------
def one(name, out, stress):
    what = parts()[name][0]
    res, fp = [], {}
    if what[0] == 'script':
        run = subprocess.run([sys.executable if what[1].endswith('.py') else 'node', os.path.join(HERE, what[1])], cwd=ROOT, capture_output=True, text=True)
        lines = [x for x in (run.stdout + '\n' + run.stderr).split('\n') if x.strip() and 'agent-proxy' not in x]
        bad = [x for x in lines if re.search(r'FEHLER|Error|assert|fail', x)]
        said = (bad or lines)[-4:] if run.returncode else lines[-1:]
        res = [{'group': 'Skripte', 'name': what[1], 'status': 'fail' if run.returncode else 'ok', 'detail': ' / '.join(said)[:600]}]
    else:
        import run
        from playwright.sync_api import sync_playwright
        httpd, base = run.serve()
        with sync_playwright() as pw:
            if what[0] == 'pixel':
                res = run.pixel_ratio_checks(pw, base)
            else:
                b = pw.chromium.launch(executable_path=run.CHROME, args=['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
                if what[0] == 'suite':
                    res, fp = run.suite(b, base, what[1])
                elif what[0] == 'device':
                    res = run.device(b, base, stress)
                elif what[0] == 'module':
                    res = getattr(__import__(what[1]), what[2])(b, base, run.add)
                else:
                    for f in what[1:]:
                        res += getattr(run, f)(b, base)
                b.close()
        httpd.shutdown()
    with open(out, 'w') as f:
        json.dump([res, fp], f)


def start(name, stress, limit):
    """Run a part and return (results, fingerprints, seconds)."""
    t, out = time.time(), tempfile.mktemp(suffix='.json')
    try:
        p = subprocess.run([sys.executable, os.path.abspath(__file__), '--one', name, '--out', out] + (['--stress'] if stress else []), cwd=ROOT, capture_output=True, text=True, timeout=limit)
        with open(out) as f:
            res, fp = json.load(f)
        os.remove(out)
        if not res:
            raise RuntimeError('kein einziger Test')
    except Exception as e:
        said = f'über {limit} s' if isinstance(e, subprocess.TimeoutExpired) else ' / '.join([x for x in p.stderr.split('\n') if x.strip() and 'agent-proxy' not in x][-3:]) or str(e)
        res, fp = [{'group': 'Testlauf', 'name': f'Teil {name} abgebrochen', 'status': 'fail', 'detail': said[:600]}], {}
    return res, fp, time.time() - t


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('part', nargs='*')
    for a in ['--all', '--list', '--stress', '--update-baseline']:
        ap.add_argument(a, action='store_true')
    ap.add_argument('--json')
    ap.add_argument('--cores', type=float, default=float(os.cpu_count() or 2))
    ap.add_argument('--one', help=argparse.SUPPRESS)
    ap.add_argument('--out', help=argparse.SUPPRESS)
    args = ap.parse_args()
    if args.one:
        one(args.one, args.out, args.stress)
        return
    every = parts()
    unknown = [n for n in args.part if n not in every]
    if unknown:
        ap.error(f"unbekannt: {' '.join(unknown)}. Es gibt: {' '.join(every)}")
    try:
        with open(PASSED) as f:
            passed = json.load(f)
    except (OSError, ValueError):
        passed = {}
    # what to run, and why
    diff, todo, why, prints = changed(), [], {}, {}
    for n, spec in every.items():
        files = files_of(n, spec)
        prints[n] = digest(files)
        hit = None if diff is None else sorted(diff & set(files))
        if args.part:
            go, why[n] = n in args.part, 'gewünscht' if n in args.part else ''
        elif args.update_baseline:
            go, why[n] = n.startswith('sound'), 'Vergleichswerte'
        elif args.all or (args.stress and n == 'device'):
            go, why[n] = True, 'alles'
        elif hit == []:
            go, why[n] = False, 'nichts geändert, wovon es abhängt'
        elif prints[n] in passed.get(n, []):
            go, why[n] = False, 'schon bestanden mit genau diesen Dateien'
        else:
            go, why[n] = True, f"geändert: {', '.join(hit[:3])}{f' und {len(hit) - 3} mehr' if len(hit) > 3 else ''}" if hit else 'kein Vergleich mit origin/main möglich'
        if go:
            todo.append(n)
    todo.sort(key=lambda n: (every[n][3] == ALONE, -every[n][1]))  # long ones first, those that run alone last
    if args.list:
        for n in every:
            print(f"{'läuft  ' if n in todo else 'entfällt'} {n:22} {every[n][1]:4d} s  {why[n]}")
        return
    if not todo:
        print('Nichts zu prüfen: seit origin/main ist nichts geändert, was ein Test berührt, oder es ist schon bestanden.')
        return
    print(f"{len(todo)} von {len(every)} Teilen: {' '.join(todo)}", flush=True)

    t0, got, lock = time.time(), {}, threading.Condition()
    free, queue = [args.cores], list(todo)

    def work(n, load):
        got[n] = start(n, args.stress, max(120, every[n][1] * 8))
        with lock:
            free[0] += load
            bad = sum(r['status'] == 'fail' for r in got[n][0])
            print(f"  {time.time() - t0:4.0f} s  {n}: {len(got[n][0])} in {got[n][2]:.0f} s{f', {bad} fehlgeschlagen' if bad else ''}", flush=True)
            lock.notify_all()
    threads = []
    with lock:
        while queue:
            n = next((n for n in queue if min(every[n][3], args.cores) <= free[0] + 1e-9), None)
            if n is None:
                lock.wait()
                continue
            queue.remove(n)
            load = min(every[n][3], args.cores)
            free[0] -= load
            threads.append(threading.Thread(target=work, args=(n, load)))
            threads[-1].start()
    for t in threads:
        t.join()

    # beside others a check that listens to a clock can slip: a failed part gets one more go, alone
    for n in [n for n in todo if len(todo) > 1 and every[n][3] != ALONE and any(r['status'] == 'fail' for r in got[n][0])]:
        again = start(n, args.stress, max(120, every[n][1] * 8))
        if not any(r['status'] == 'fail' for r in again[0]):
            for r in got[n][0]:
                if r['status'] == 'fail':
                    again[0].append({'group': 'Wacklig', 'name': r['name'], 'status': 'warn', 'detail': f"allein bestanden, neben anderen nicht: {r['detail']}"[:600]})
        got[n] = again
    digest.__defaults__[0].clear()  # read the files again: what passed only counts if nobody changed them meanwhile
    moved = [n for n in todo if digest(files_of(n, every[n])) != prints[n]]
    for n in todo:
        if n not in moved and not any(r['status'] == 'fail' for r in got[n][0]):
            passed[n] = [*[x for x in passed.get(n, []) if x != prints[n]], prints[n]][-8:]
    with open(PASSED, 'w') as f:
        json.dump(passed, f)

    res = [{**r, 'part': n} for n in todo for r in got[n][0]]
    if args.update_baseline:
        with open(os.path.join(HERE, 'baseline.json'), 'w') as f:
            json.dump({k: v for n in todo for k, v in got[n][1].items()}, f, separators=(',', ':'))
    if args.json:
        with open(args.json, 'w') as f:
            json.dump(res, f, ensure_ascii=False, indent=1)
    label = {'ok': 'OK     ', 'fail': 'FEHLER ', 'warn': 'WARNUNG', 'known': 'BEKANNT'}
    for r in res:
        if r['status'] != 'ok':
            print(f"{label[r['status']]} {r['part']} · {r['name']}: {r['detail']}")
    if moved:
        print(f"ACHTUNG: während des Laufs geänderte Dateien, das zählt nicht als bestanden: {' '.join(moved)}")
    n = lambda s: sum(r['status'] == s for r in res)
    print(f"{len(res)} Tests in {time.time() - t0:.0f} s: {n('ok')} OK, {n('fail')} Fehler, {n('warn')} Warnungen, {n('known')} bekannt")
    sys.exit(1 if n('fail') or moved else 0)


if __name__ == '__main__':
    main()
