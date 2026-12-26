from gsim import *; from ladder import clips
p,o=load_(sys.argv[1]); S=o['S']; X=tests(); R={}; r=np.random.default_rng(0)
def put(k,i,y): y=y/np.sqrt((y**2).mean())*.06; R.setdefault(k,[]).append((human(y,SR),np.zeros(3)))
def stats_(D):
    q={'vowel inside':[],'near consonant':[]}
    return q
for i,(d,fa,fb) in enumerate(X):
    n=fb-fa; T=[(t,max(0,x-fa),min(n,y-fa)) for t,x,y in d['tok'] if y>fa and x<fb]; g=d['g'][fa:fb]; e=d['eff'][fa:fb]; st=12*np.log2(g)
    vw=np.zeros(n)
    for t,x,y in T:
        if t in VOW and y-x>16: vw[x+6:y-6]=1
    vw=smooth(vw,7)
    def go(k,s): dd=dict(tok=T,g=(2**(s/12)).astype(np.float32),eff=e,spk=d['spk']); E,N,V=predict(p,S,dd,0,n); put(k,i,render(E,N,V,dd['g']))
    s1=smooth(st,21); go('smooth 25 ms',smooth(st,5)); go('smooth 50 ms',smooth(st,9)); go('smooth 100 ms',s1); go('smooth only inside vowels',st*(1-vw)+s1*vw); go('smooth only elsewhere',st*vw+s1*(1-vw))
    det=st-s1; m=vw>.99; sd=det[m].std() if m.any() else 0
    # noise of the same strength and spectrum instead
    a=np.fft.rfft(det); ph=np.exp(2j*np.pi*r.random(len(a))); go('detail with random phases',s1+np.fft.irfft(np.abs(a)*ph,n)); go('white-ish jitter',s1+(smooth(r.standard_normal(n),3))*det.std()*1.5)
    if i in(0,5): print(d['spk'],'detail cents: inside vowels',round(100*sd,1),'elsewhere voiced',round(100*det[(vw<.01)&(d['V'][fa:fb]>.9)].std(),1),flush=True)
table(R)
