"""tone.py DIR: how much louder the real singer is than the synthetic one, over frequency, mean of all vowels and notes"""
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
import sys; from mine import *
real=pickle.load(open('real.pkl','rb')); G=np.array([0,47,98,152,210,271,337,408,483,563,648,740,837,941,1052,1171,1298,1433,1578,1732,1897,2073,2260,2461,2675,2904,3148,3408,3687,3984,4301,4640,5002,5388,5800,6240,6711,7213,7749,8321,8932,9584,10281,11025,12500,14000,16000,18000,20000.])
def lev(r): f,h,n=r['h']; return f,10*np.log10(10**(h/10)+10**(n/10))
def curve(D,s,sig=.33):
    n=N.index(s); acc=np.zeros(len(G)); wt=np.zeros(len(G)); 
    for v in 'aeiou':
        for r,q in zip(real[s,v],D[s,v]):
            if not q: continue
            f,a=lev(r); g,b=lev(q); m=min(len(a),len(b)); d=np.clip(a[:m]-b[:m],-25,25); d-=10*np.log10((10**(a[:m]/10)).sum()/(10**(b[:m]/10)).sum()); lf=np.log2(f[:m])
            for i,x in enumerate(np.log2(np.maximum(G,60))): w=np.exp(-.5*((lf-x)/sig)**2); 
            W=np.exp(-.5*((lf[None]-np.log2(np.maximum(G,60))[:,None])/sig)**2); acc+=W@d/(W.sum(1)+1e-9)*np.minimum(1,W.sum(1)); wt+=np.minimum(1,W.sum(1))
    return acc/np.maximum(wt,.5)
if __name__=='__main__':
    D=allof(sys.argv[1]); C={s:curve(D,s) for s in N}; json.dump({s:C[s].tolist() for s in N},open('tone.json','w'))
    at=[5,7,9,12,15,18,21,24,26,28,30,32,34,36,38,40,42,44,46,48]; print(' '*9,' '.join(f'{int(G[i]):5d}' for i in at))
    for s in N: print(f'{s:9s}',' '.join(f'{C[s][i]:5.0f}' for i in at))
