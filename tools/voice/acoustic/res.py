"""resonances that stand still: mean over all vowels and notes of the level per twelfth of an octave, against its own octave-wide mean; and how wide and deep the hills and valleys of single vowels are"""
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
from mine import *; import sys
real=pickle.load(open('real.pkl','rb')); C=300*2**(np.arange(0,62)/12)
def lt(R,s):
    A=[]
    for v in 'aeiou':
        for r in R[s,v]:
            if not r: continue
            f,h,n=r['h']; p=10*np.log10(10**(h/10)+10**(n/10)); A.append(np.interp(np.log(C),np.log(f),p)-p[f<4000].max())
    return np.array(A)
def rough(a): k=np.exp(-.5*(np.arange(-12,13)/5.)**2); k/=k.sum(); e=np.pad(a,12,mode='edge'); return a-np.convolve(e,k,'valid')
M={d:allof(d) for d in sys.argv[1:]}
for s in N:
    for n,R in [('REAL',real)]+list(M.items()):
        A=lt(R,s); m=rough(A.mean(0)); one=np.array([rough(a) for a in A]); hi=C>2200
        lo=C<=2200; print(f'{s:9s}{n[-6:]:7s} below 2.2k {one[:,lo].std():.1f} standing: largest {m.max():4.1f} dB at {C[m.argmax()]:5.0f} Hz, spread {m.std():.1f} | above 2.2 kHz spread of single vowels {one[:,hi].std():.1f}, deepest {one[:,hi].min():.0f}')
