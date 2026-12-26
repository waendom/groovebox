"""all held notes of the six singers' recordings → real.pkl {(name,vowel): [dict…]}, notes.json for the synth"""
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
from met import *
import pickle
def safe(x,a):
    try:
        r=steady(x,near=None,a=a,b=a+1); f,h,_=r['h']
        if np.median(h[1:13:2]-np.maximum(h[0:12:2],h[2:14:2]))>10: r=steady(x,near=2*r['f0'],a=a,b=a+1)
        return r
    except Exception: return None
V=VOCALSET; R={}; N=['SOUL F','EDGE F','SOUL M','VELVET M','CLEAR M','SMOKE M']
for n,s in zip(N,('f1','f8','m1','m5','m6','m11')):
    for v in 'aeiou':
        x=rd(f'{V}{s}_long_straight_{v}.wav'); L=len(x)/SR; got=[]
        for a in np.arange(.2,L-1.1,.4):
            seg=x[int(a*SR):int((a+1)*SR)]
            if np.sqrt((seg**2).mean())<.25*np.sqrt((x**2).mean()): continue
            for near in (None,):
                r=safe(x,a)
                if not r or r['jit']>5 or r['hnr'][0]<15 or r['cpp']<9: continue
                # an octave too low shows as every second harmonic missing
                f,h,_=r['h']; 
                if np.median(h[1:12:2]-h[0:12:2])>12: continue
                got.append(r); break
        # one per note: the clearest
        out=[]
        for r in sorted(got,key=lambda r:-sum(r['hnr'][:4])):
            if all(abs(12*np.log2(r['f0']/q['f0']))>1.5 for q in out): out.append(r)
        R[n,v]=sorted(out,key=lambda r:r['f0'])
        for r in R[n,v]: print(row(n+' '+v,r),flush=True)
pickle.dump(R,open('real.pkl','wb')); json.dump([{v:[r['f0'] for r in R[n,v]] for v in 'aeiou'} for n in N],open('pitch.json','w'))
