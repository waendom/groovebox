import math,collections,pickle,random,re,sys,time
import numpy as np, numba as nb
W=[l.rstrip('\n').split('\t') for l in open('cmu.tsv')]
W=[(w.replace("'",''),p.split()) for w,p in W if re.fullmatch("[a-z']+",w)]
seen=set(); D=[]
for w,p in W:
    if w in seen or not w: continue
    seen.add(w); D.append((w,p))
base=lambda p:p.rstrip('012')
PH=sorted({base(x) for _,p in D for x in p}); pi={p:i+1 for i,p in enumerate(PH)}; K=len(PH)+1
# a letter gives nothing, one sound or two; chunk id = a*K+b (0 = none)
@nb.njit
def viterbi(L,P,T,K,out):
    n,m=len(L),len(P); B=np.full((n+1,m+1),-1e18); bk=np.zeros((n+1,m+1),np.int64); B[0,0]=0
    for i in range(n):
        for j in range(m+1):
            if B[i,j]<-1e17: continue
            for k in range(3):
                if j+k>m: break
                c=0 if k==0 else P[j]*K if k==1 else P[j]*K+P[j+1]
                s=B[i,j]+T[L[i],c]
                if s>B[i+1,j+k]: B[i+1,j+k]=s; bk[i+1,j+k]=k
    j=m
    for i in range(n,0,-1): out[i-1]=bk[i,j]; j-=bk[i,j]
    return B[n,m]
Ls=[np.array([ord(c)-97 for c in w]) for w,_ in D]; Ps=[np.array([pi[base(x)] for x in p]) for _,p in D]
# start: letter/phone co-occurrence by relative position
T=np.full((26,K*K),-12.); 
cnt=np.zeros((26,K*K))
for L,P in zip(Ls,Ps):
    for i,l in enumerate(L):
        for j,p in enumerate(P):
            cnt[l,p*K]+=math.exp(-4*abs((i+.5)/len(L)-(j+.5)/len(P)))
cnt=cnt/cnt.sum(1,keepdims=True); prior=cnt.sum(0); 
T=np.log(cnt/(prior+1e-9)*.05+1e-5); T[:,0]=-3.5
for a in range(1,K):
    for b in range(1,K): T[:,a*K+b]=np.logaddexp(T[:,a*K],-9)+T[:,b*K]-3
out=np.zeros(64,np.int64)
for it in range(8):
    cnt=np.zeros((26,K*K)); tot=0; bad=0
    for L,P in zip(Ls,Ps):
        s=viterbi(L,P,T,K,out)
        if s<-1e17: bad+=1; continue
        tot+=s; j=0
        for i,l in enumerate(L):
            k=out[i]; c=0 if k==0 else P[j]*K if k==1 else P[j]*K+P[j+1]; cnt[l,c]+=1; j+=k
    T=np.log((cnt+1e-3)/(cnt.sum(1,keepdims=True)+1e-3*K*K)); print(it,round(tot/len(Ls),3),'bad',bad,flush=True)
# labels with stress; drop words whose spelling and sound have little to do with each other
A=[]; lab=collections.Counter()
for (w,p),L,P in zip(D,Ls,Ps):
    s=viterbi(L,P,T,K,out)
    if s<-1e17 or s/len(w)<-3.4: continue
    j=0; g=[]
    for i in range(len(w)): g.append(' '.join(p[j:j+out[i]])); j+=out[i]
    A.append((w,p,g)); lab.update(g)
print(len(D),'->',len(A),'labels',len(lab)); keep={l for l,c in lab.items() if c>=12}; A=[a for a in A if all(x in keep for x in a[2])]; print('keep',len(keep),len(A))
for w in ['moonlight','shimmer','extraordinary','example','queue','phoenix','tongue','rhythm','use','one']:
    for a in A:
        if a[0]==w: print(w,a[2])
pickle.dump((A,sorted(keep)),open('aligned.pkl','wb'))
