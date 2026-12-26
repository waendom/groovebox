"""one.py MODULE FUNCTION: one check function of tests/ alone, e.g. one.py singer singer_checks"""
import os, sys, traceback; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tests'))
from run import serve, CHROME
from playwright.sync_api import sync_playwright
import importlib
m = importlib.import_module(sys.argv[1]); f = getattr(m, sys.argv[2])
httpd, base = serve()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
    try: f(b, base, lambda res, g, n, ok, d='': print('OK ' if ok else 'FEHLER', n, '' if ok else d))
    except Exception: print(traceback.format_exc()[-900:])
    b.close()
httpd.shutdown()
