from gsim import *; from feedt import phrases,lab; from ladder import clips
p,o=load_(sys.argv[1]); S=o['S']; X=tests(); R={}
def put(k,i,y): y=y/np.sqrt((y**2).mean())*.06; R.setdefault(k,[]).append((human(y,SR),np.zeros(3)))
for i,((s,wf,a,b),(d,fa,fb)) in enumerate(zip(clips()[0],X)):
    n=fb-fa; T=[(t,max(0,x-fa),min(n,y-fa)) for t,x,y in d['tok'] if y>fa and x<fb]; g=d['g'][fa:fb]
    def go(k,tok,eff,g=g): dd=dict(tok=tok,g=g,eff=eff.astype(np.float32),spk=s); E,N,V=predict(p,S,dd,0,n); put(k,i,render(E,N,V,g))
    e=d['eff'][fa:fb]; go('all real',T,e); go('effort 0',T,e*0); nb=[('_' if t in('AP','EX','VF','Q') else t,x,y) for t,x,y in T]; go('no breaths',nb,e); go('no breaths, effort 0',nb,e*0)
    L=lab(wf.replace('/wav/','/lab/').replace('.wav','.lab')); ph=phrases(L,a,b,d['f'][fa:fb]); 
    for q in ph: q['ph']=[z.rstrip('1') for z in q['text'][1:-1].split()]
    tk,nt=layout(ph,n); go('own lengths',tk,e); 
    # own lengths, but the breaths of the recording where there is silence
    t2=[]; 
    for t,x,y in tk:
        if t!='_': t2.append((t,x,y)); continue
        c=x
        for u,xx,yy in T:
            xx,yy=max(xx,x),min(yy,y)
            if u in('AP','EX') and yy-xx>4:
                if xx>c: t2.append(('_',c,xx))
                t2.append((u,xx,yy)); c=yy
        if y>c: t2.append(('_',c,y))
    go('own lengths + breaths',t2,e); 
    # smoother pitch only
    st=12*np.log2(g); go('pitch smoothed 100 ms',T,e,(2**(smooth(st,21)/12)).astype(np.float32))
table(R)
