from ladder import *
C,k=clips(); R={}
for q,(n,f,a,b) in enumerate(C):
    x=clip(f,a,b); lo,hi=(60,600) if n=='acv' else (120,1000); t=Take(x,lo,hi); N=clean_noise(t); T=t.tone(t.D); o={'leak taken off':T+t.noise(N=N),'half':T+t.noise(N=t.N-.35)}
    t2=Take.__new__(Take); 
    for m,y in o.items(): R.setdefault(m,[]).append((human(y,SR),dns(y,SR)))
    B=np.exp(2*t.N[t.a.v]).mean(0); L=np.exp(2*N[t.a.v]).mean(0); print(n,[round(10*np.log10(B[i:j].mean()/L[i:j].mean()),1) for i,j in ((2,21),(21,43),(43,85),(85,170),(170,340))])
for m,r in R.items(): print(f'{m:24s} margin {np.mean([h["margin"] for h,_ in r]):5.2f} dnsmos {np.mean([d for _,d in r],0).round(2)}',[round(h['margin'],1) for h,_ in r],flush=True)
