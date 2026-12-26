"""shot.py STEPS.py OUT [query]: the app as a Pixel 9 shows it. STEPS is Python that gets p (the page), js(code), key(code), tap(label),
snap(name); in the page a = the app, u = its ui. Every snap is a PNG in OUT, sheet.png shows all of them."""
import os, sys, math; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tests'))
from run import CHROME, serve
from playwright.sync_api import sync_playwright
from PIL import Image
httpd, base = serve(); out=os.path.join(sys.argv[2],''); os.makedirs(out,exist_ok=True)
hashq = sys.argv[3] if len(sys.argv)>3 else 'demo&test'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width':412,'height':785}, is_mobile=True, has_touch=True, device_scale_factor=2.625)
    p = ctx.new_page(); errs=[]
    p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    p.goto(base+f'/index.html?{hashq}#song'); p.wait_for_selector("html[data-ready='true']")
    js=p.evaluate; js("()=>{window.a=groovebox;window.u=a.ui}")
    names=[]
    def snap(n, full=False): p.wait_for_timeout(300); (p.screenshot(path=out+n+'.png') if full else p.locator('.window').screenshot(path=out+n+'.png')); names.append(n)
    def key(c,m=None):
        if m: p.keyboard.down(m)
        p.keyboard.press(c)
        if m: p.keyboard.up(m)
        p.wait_for_timeout(60)
    def tap(label): p.locator(f'#screen [aria-label="{label}"]').first.tap(); p.wait_for_timeout(80)
    try: exec(open(sys.argv[1]).read())
    finally: print('errors:', errs)
    b.close()
httpd.shutdown()
if names:
    ims=[Image.open(out+f+'.png').convert('RGB') for f in names]; w=max(i.width for i in ims); h=max(i.height for i in ims)
    n=min(4,len(ims)); r=math.ceil(len(ims)/n)
    o=Image.new('RGB',(w*n+20*(n-1),h*r+20*(r-1)),'white')
    for i,m in enumerate(ims): o.paste(m,((i%n)*(w+20),(i//n)*(h+20)))
    s=min(1,1900/o.width); o.resize((int(o.width*s),int(o.height*s))).save(out+'sheet.png')
