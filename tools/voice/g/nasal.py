"""nasal + w: how dark and how quiet, recorded against the mouth model, as itself and as the six voices"""
import sys; from ac import *; from evalac import predict; from conv import turned; import pickle
CV=pickle.load(open('conv.pkl','rb')); W2=np.gradient(GR); lo=(GR>200)&(GR<1200); hi=(GR>=1200)&(GR<5000)
def lv(E,N,V): p=V[:,None]*np.exp(2*E.astype(np.float64))*60+np.exp(2*N.astype(np.float64)); return 4.343*np.log((p[:,lo]*W2[lo]).sum(1)+1e-9),4.343*np.log((p[:,hi]*W2[hi]).sum(1)+1e-9)
if __name__=='__main__':
    ms=[(a,)+load_(a) for a in (sys.argv[1:] or ['acs2.pkl'])]; R={}; 
    for f in sorted(glob.glob('fe/acv_*'))+sorted(glob.glob('fe/aid_*')):
        d=load(f); tk=d['tok']
        for i in range(1,len(tk)-3):
            if tk[i][0] in VOW and tk[i+1][0] in('M','N') and tk[i+2][0]=='W' and tk[i+3][0] in VOW and tk[i+3][2]-tk[i+3][1]>24:
                a,b=tk[i][1]-20,min(d['n'],tk[i+3][2]+20); T=[(tk[i][1]+tk[i][2])//2,(tk[i+1][1]+tk[i+1][2])//2,(tk[i+2][1]+tk[i+2][2])//2,tk[i+3][1]+2,tk[i+3][1]+6,tk[i+3][1]+12,tk[i+3][1]+20]
                def put(k,E,N,V): l,h=lv(E,N,V); g=lambda q:[np.mean(q[max(0,t-a-1):t-a+2]) for t in T]; R.setdefault((d['spk'],k),[]).append(g(l)+g(h))
                E,N,V=[d[k][a:b].astype(np.float32) for k in 'ENV']; put('recorded',E,N,V)
                sex='f' if d['spk']=='aid' else 'm'
                for t in (('f1','f8') if sex=='f' else ('m1','m5','m6','m11')): e,n=turned(E,N,V,CV[(d['spk'],t)]); put('recorded, turned into '+t,e,n,V)
                for m,p,o in ms:
                    put(m,*predict(p,o['S'],d,a,b))
                    for t in (('f1','f8') if sex=='f' else ('m1','m5','m6','m11')): put(m+' as '+t,*predict(p,o['S'],d,a,b,spk=t))
    print('                                     quiet: vowel nasal w +10 +30 +60 +100 ms  | bright (1.2-5k minus 0.2-1.2k)')
    for k,r in sorted(R.items()): r=np.median(np.array(r),0); print(f'{k[0]} {k[1]:30s}',len(R[k]),np.round(r[:7]-r[0],1),np.round(r[7:]-r[:7],1))
