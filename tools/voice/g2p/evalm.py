import numpy as np,pickle,sys
P,labs,test=pickle.load(open('model.pkl','rb')); li={l:i for i,l in enumerate(labs)}; NL=len(labs); W=7
prim=[1 if '1' in l else 0 for l in labs]; vow=[1 if any(c in l for c in '012') else 0 for l in labs]
def net(x,q,f):
    n=len(x); h=np.zeros((n,5),np.float32)
    for i,(s,v) in enumerate(f): h[i,0]=s; h[i,1+min(v,3)]=1
    z=np.concatenate([P['ec'][x].reshape(n,-1),P['eq'][q].reshape(n,-1),h],1); a=np.maximum(z@P['w1']+P['b1'],0); b=np.maximum(a@P['w2']+P['b2'],0); o=b@P['w3']+P['b3']; o-=o.max(1,keepdims=True); return o-np.log(np.exp(o).sum(1,keepdims=True))
def g2p(w,beam=6):
    L=[0]*W+[ord(c)-96 for c in w]+[0]*W; B=[(0.,[NL]*4,0,0)]
    for i in range(len(w)):
        lp=net(np.array([L[i:i+2*W+1]]*len(B)),np.array([b[1][-4:] for b in B]),[(b[2],b[3]) for b in B]); C=[]
        for b,l in zip(B,lp):
            for k in np.argsort(-l)[:beam]:
                if prim[k] and b[2]: continue
                C.append((b[0]+l[k],b[1]+[k],b[2]|prim[k],b[3]+vow[k]))
        B=sorted(C,key=lambda c:-c[0])[:beam]
    G=[b for b in B if b[2] and b[3]] or B; return [x for k in G[0][1][4:] for x in labs[k].split()]
def ed(a,b):
    d=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        p,d[0]=d[0],i
        for j,y in enumerate(b,1): p,d[j]=d[j],min(d[j]+1,d[j-1]+1,p+(x!=y))
    return d[-1]
if __name__=='__main__':
    ns=lambda p:[x.rstrip('012') for x in p]; e=e2=n=w=w2=0
    for t,p,g in test[:2000]:
        h=g2p(t); e+=ed(h,p); e2+=ed(ns(h),ns(p)); n+=len(p); w+=h!=p; w2+=ns(h)!=ns(p)
    print('PER',round(e/n,4),'PER ohne Betonung',round(e2/n,4),'WER',w/2000,'WER ohne Betonung',w2/2000)
    for t in 'zoravellian moonshimmer supercalifragilisticexpialidocious starfall glimmerwood waendom drumnbass synthwave kyrielle jabberwocky vibeology skrrt brrr shaba dadoo neverending nightcrawler heartbeats lovelorn'.split(): print(t,' '.join(g2p(t)))
