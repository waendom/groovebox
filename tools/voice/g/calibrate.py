"""calibrate.py F_ROOT [rounds]: brings the loudness of the six voices to that of version F, so that a song keeps its mix; writes `level` in js/vox/singers.js.
The colour is not touched. A first version also bent it towards the singers' own held notes, by up to 6 dB; on whole lines that made SOUL F about 8 dB
too strong between 1.4 and 4.5 kHz: nasal and pushing (colour.py)"""
import sys,os,re,subprocess,shutil; from balance import *
R=os.path.abspath(os.path.join(HERE,'../../..')); F=sys.argv[1]; n=int(sys.argv[2]) if len(sys.argv)>2 else 2; P='/tmp/cal/'; js=R+'/js/vox/singers.js'
def run(root,d,what): shutil.rmtree(d,ignore_errors=True); subprocess.run(['node',HERE+'/listen.mjs',root,d,what],check=True)
loud=lambda d,i:np.mean([lufs(rd(f)) for f in sorted(glob.glob(f'{d}/{i}_line_*.f32'))])
run(F,P+'F','lines'); goal=[loud(P+'F',i) for i in range(6)]
for k in range(n):
    run(R,P+'G','lines'); t=open(js).read()
    for i,l in enumerate([l for l in t.split('\n') if l.startswith("  { name: '")]):
        d=loud(P+'G',i)-goal[i]; lv=float(re.search(r'level: (-?[\d.]+)',l)[1])-d; t=t.replace(l,re.sub(r'level: -?[\d.]+',f'level: {lv:.1f}',l)); print(NM[i],'loudness off by',round(d,1),flush=True)
    open(js,'w').write(t)
