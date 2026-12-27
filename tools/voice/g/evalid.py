from evalac import *; from gtest import put
if __name__!="__main__": sys.argv=["","acg1.pkl"]
p,o=load_(sys.argv[1]); R={}; W_=sys.argv[2:]
def mixp(p,who): # a new row for a blend
    q=dict(p); s=p['sp'].d.copy(); s[SID['v0']]=sum(w*s[SID[k]] for k,w in who); q['sp']=P(s); return q
F=[('own',None),('f1/m6',([('f1',1)],[('m6',1)])),('f8/m1',([('f8',1)],[('m1',1)])),('all f/all m',([(f'f{i}',1/9) for i in range(1,10)],[(f'm{i}',1/11) for i in range(1,12)])),('f1/m5 + half acv',([('f1',.5),('acv',.5)],[('m5',.5),('acv',.5)])),('f1/m11 .7 + mean',([('f1',.7)]+[(f'f{i}',.3/9) for i in range(1,10)],[('m11',.7)]+[(f'm{i}',.3/11) for i in range(1,12)]))]
for i,(d,a,b) in enumerate(tests() if __name__=="__main__" else []):
    for n,w in F:
        q,s=(p,None) if w is None else (mixp(p,w[0 if d['spk']=='aid' else 1]),'v0'); E,N,V=predict(q,o['S'],d,a,b,spk=s,seed=3); put(R,n.replace('/','_'),i,render(E,N,V,d['g'][a:b]))
if __name__=="__main__": table(R)
