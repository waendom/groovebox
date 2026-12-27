"""calibrate.py F_ROOT [rounds]: brings the colour of the six voices to that of the six singers' own held notes and their loudness to that of version F, so that a song keeps its mix; writes db and level in js/vox/singers.js"""
import sys,os,re,subprocess,shutil; from balance import *
R=os.path.abspath(os.path.join(HERE,'../../..')); F=sys.argv[1]; n=int(sys.argv[2]) if len(sys.argv)>2 else 2; P='/tmp/cal/'; js=R+'/js/vox/singers.js'
def run(root,d,what): shutil.rmtree(d,ignore_errors=True); subprocess.run(['node',HERE+'/listen.mjs',root,d,what],check=True)
loud=lambda d,i:np.mean([lufs(rd(f)) for f in sorted(glob.glob(f'{d}/{i}_line_*.f32'))])
run(F,P+'F','lines'); goal=[loud(P+'F',i) for i in range(6)]; human=[[(v,n_,mid(h)) for v in 'aeiou' for n_,h in held(s,v)] for s in S]
def rows(): return [l for l in open(js).read().split('\n') if l.startswith("  { name: '")]
for k in range(n):
    run(R,P+'G','vowel,lines'); t=open(js).read()
    for i,l in enumerate(rows()):
        D=np.median([(ltas(mid(rd(f"{P}G/{i}_vowel_{v}_{m}.f32")))-ltas(h)) for v,m,h in human[i]],0); D-=D[1:4].mean(); D[0]=np.clip(D[0],-3,3); old=[float(x) for x in re.search(r'db: \[([^\]]*)\]',l)[1].split(',')]; new=np.clip(np.array(old[:8])-.7*D,-6,6); new=[*new,new[-1]]; lv=float(re.search(r'level: (-?[\d.]+)',l)[1])+goal[i]-loud(P+'G',i)
        m=re.sub(r'db: \[[^\]]*\]','db: ['+', '.join(f'{x:.1f}' for x in new)+']',l); m=re.sub(r'level: -?[\d.]+',f'level: {lv:.1f}',m); t=t.replace(l,m); print(NM[i],'colour off by',D.round(0).astype(int).tolist(),'loudness off by',round(loud(P+'G',i)-goal[i],1),flush=True)
    open(js,'w').write(t)
