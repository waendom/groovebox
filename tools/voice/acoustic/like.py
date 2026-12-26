"""how alike the shape of one period is, real and synthetic: phases of the first 12 harmonics after the best shift, weighted by loudness (1 = the same).
like.py DIR …: folders of vow.mjs; the lowest notes of the four male singers against the same moment of their recordings"""
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
from mine import *
V=VOCALSET
def cyc(x,near):
    f=f0of(x,near); y=warp(x,f); P=512; n=len(y)//P; C=np.fft.rfft(y[:n*P].reshape(n,P),axis=1)[:,1:13]; h=np.arange(1,13); D=C*np.exp(-1j*np.angle(C[:,:1])*h); return D.mean(0)
def alike(a,b):
    w=np.sqrt(abs(a)*abs(b)); d=np.angle(a)-np.angle(b); h=np.arange(1,13); return max((w*np.cos(d-h*t)).sum()/w.sum() for t in np.linspace(0,2*np.pi,720))
def alike2(a,b): return max(alike(a,b),alike(a,-b))
if __name__=='__main__':
    O=[]
    for s,sg in {'SOUL M':'m1','VELVET M':'m5','CLEAR M':'m6','SMOKE M':'m11'}.items():
        si=N.index(s)
        for v in 'aeiou':
            x=rd(f'{V}{sg}_long_straight_{v}.wav')[int(1.5*SR):int(2.7*SR)]; f=f0of(x,None); f0=np.median(f[f>0])
            if not PIT[si][v] or abs(PIT[si][v][0]/f0-1)>.06: continue
            R=cyc(x,f0); q=[alike2(R,cyc(np.fromfile(f'{d}/{si}_{v}_rec0.f32',np.float32).astype(float)[48000:86400],PIT[si][v][0])) for d in sys.argv[1:]]; O.append(q); print(s,v,round(float(f0)),'Hz',*(f'{a:.2f}' for a in q))
    print('mean',*(f'{a:.2f}' for a in np.mean(O,0)))
