"""how long consonants last when people sing"""
from data import *; import collections,pickle
def run():
    A=everything('fe/a*.npz'); C=collections.defaultdict(list); R=collections.defaultdict(list)
    for d in A:
        if istest(d,A): continue
        t=[]
        for x in d['tok']: # closure and burst are one consonant
            if t and t[-1][0]==x[0]+'c': R[x[0]].append((t[-1][2]-t[-1][1])/max(1,x[2]-t[-1][1])); t[-1]=(x[0],t[-1][1],x[2])
            else: t.append(x)
        for i,(p,a,b) in enumerate(t):
            q=p.rstrip('c') if p not in('_',) else p
            if q not in CON: continue
            j=i
            while j<len(t) and t[j][0].rstrip('c') in CON: j+=1
            k=i
            while k>=0 and t[k][0].rstrip('c') in CON: k-=1
            nv=j<len(t) and t[j][0] in VOW; pv=k>=0 and t[k][0] in VOW; n=j-k-1
            C[(q,'mid' if nv and pv else 'start' if nv else 'end',min(n,3))].append((b-a)/200)
    return {k:(float(np.median(v)),len(v)) for k,v in C.items()},{k:float(np.median(v)) for k,v in R.items()}
if __name__=='__main__':
    C,R=run(); pickle.dump((C,R),open('durs.pkl','wb')); 
    for q in ('S','T','K','N','M','L','R','DH','B','F','HH','W','DX'): print(q,{(w,n):(round(1000*C[(q,w,n)][0]),C[(q,w,n)][1]) for w in('mid','start','end') for n in(1,2) if (q,w,n) in C})
    print('closure share',{k:round(v,2) for k,v in R.items()})
