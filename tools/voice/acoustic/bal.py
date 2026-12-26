import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
from mine import *; import pickle
C=np.array([200,315,500,800,1250,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000.]); real=pickle.load(open('real.pkl','rb'))
def third(r):
    f,h,n=r['h']; p=10**(h/10)+10**(n/10); p/=p[f<11000].sum(); o=[]
    for c in C: 
        m=(f>=c/1.19)&(f<c*1.19); o.append(max(-75,10*np.log10(p[m].sum()+1e-9)) if m.any() else np.nan)
    return np.array(o)
if __name__=='__main__':
    print(' '*16,' '.join(f'{int(c):5d}' for c in C))
    M={d:allof(d) for d in sys.argv[1:]}
    for s in N:
        a=np.nanmean([third(r) for v in 'aeiou' for r in real[s,v]],0); print(f'{s:9s} REAL  ',' '.join(f'{x:5.0f}' for x in a))
        for d in M: b=np.nanmean([third(r) for v in 'aeiou' for r in M[d][s,v] if r],0); print(f'{s:9s} {d[-6:]:6s}',' '.join(f'{x:5.0f}' for x in b))
