"""the ten held-out places again: what the model says for these sounds, times and pitch, made audible with the plain filter"""
import sys,pickle; from ac import *; from syn import *; from judge import human,dns; import wave
from ladder import wavw
AT={'acv':(8,18),'aid':(30,40)}
MG=mel_=lambda f:1127*np.log(1+f/700)
def up(M): # 80 points → 513
    x=mel_(np.minimum(FQ,18000)); g=mel_(GR); out=np.array([np.interp(x,g,m) for m in M]); hi=FQ>18000; out[:,hi]-=(FQ[hi]-18000)/2500; return out
def render(E,N,V,g,seed=1,ph=None):
    n=len(g)*HOP; pc=phase(g,n); Ed=up(E); Kh=PER//2+1; A=tone_amp(Ed,g,Kh); P_=minph(Ed); h=np.arange(Kh); th=np.array([np.interp(h*g[i],FQ,P_[i]) for i in range(len(g))]); th=th if ph is None else ph(th,h,g)
    return play(A*np.exp(1j*th)*V[:,None],g,pc,n)+hiss(np.exp(up(N)),n,np.random.default_rng(seed))
def tests(D=None): # the ten songs held back, kept apart so that a test does not need all recordings in memory
    if D is None and os.path.exists('tests.pkl'): return pickle.load(open('tests.pkl','rb'))
    A=everything() if D is None else D; o=[]
    for d in A:
        if istest(d,A): a,b=AT[d['spk']]; o.append((dict(d,E=d['E'].astype(np.float32),N=d['N'].astype(np.float32)),a*200,b*200))
    if D is None: pickle.dump(o,open('tests.pkl','wb'))
    return o
def predict(p,S,d,a,b,spk=None,seed=0,g=None,z=1.):
    pad=60; s=max(0,a-pad); c,x=frames(d['tok'],d['g'] if g is None else g,d['eff'],s,b); r=np.random.default_rng(seed); y=fwd(p,c[None],x[None],np.array([SID[spk or d['spk']]]),znoise(r,1,b-s)*z).d[0,a-s:]
    return y[:,:K]*S['es']+S['em'],y[:,K:2*K]*S['ns']+S['nm'],np.clip((y[:,2*K]+1)/2,0,1)
def table(R):
    for m,r in R.items(): print(f'{m:30s} margin {np.mean([h["margin"] for h,_ in r]):5.2f} syn {np.mean([max(h["synsing"],h["synsp"]) for h,_ in r]):.3f} sing {np.mean([max(h["sing"],h["mf"]) for h,_ in r]):.2f} dnsmos {np.mean([q for _,q in r],0).round(2)}',[round(h['margin'],1) for h,_ in r],flush=True)
if __name__=='__main__':
    X=tests(); R={}; os.makedirs('ev',exist_ok=True)
    def put(k,i,y): y=y/np.sqrt((y**2).mean())*.06; R.setdefault(k,[]).append((human(y,SR),dns(y,SR))); wavw(f'ev/{i}_{k}.wav',y*2)
    for i,(d,a,b) in enumerate(X):
        if 'oracle' in sys.argv: put('oracle80',i,render(d['E'][a:b],d['N'][a:b],d['V'][a:b],d['g'][a:b]))
        for f in [q for q in sys.argv[1:] if q!='oracle']: p,o=load_(f); E,N,V=predict(p,o['S'],d,a,b); put(f,i,render(E,N,V,d['g'][a:b])); 
    table(R)
