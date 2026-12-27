"""clarity of speech: recorded sentences, the model with their real times and pitch, as itself and as our voices"""
import sys; AV=sys.argv[1:]; from clear import *; import json; from data import load as ld; from evalvoc import through; import data
J=json.load(open('speech.json')); A=json.load(open('align.json')); r=np.random.default_rng(3); K_=[k for k in J if k[:3]=='kat']; Vv=[k for k in J if k[:2]=='v1']; T_=[K_[i] for i in r.choice(len(K_),8,False)]+[Vv[i] for i in r.choice(len(Vv),8,False)]
p,q=load_('voc3.pkl')
def go(name,f):
    c=[];l=[]
    for i,k in enumerate(T_): y,lp=heard(f(k,i)); c.append(min(1,cer(J[k]['text'],y))); l.append(lp)
    print(f'{name:26s} female {100*np.mean(c[:8]):5.1f} male {100*np.mean(c[8:]):5.1f}  fit {np.mean(l):.2f}',flush=True)
D={k:ld(f'fe/{k}.npz') for k in T_}
go('recorded',lambda k,i:np.load(f'wv/{k}.npy').astype(float)/32768); go('measured',lambda k,i:through(p,q['S'],D[k]['E'].astype(np.float32),D[k]['N'].astype(np.float32),D[k]['V'],D[k]['g']))
for m in AV:
    a,o=load_(m)
    for w in (None,'f1/m1'):
        def f(k,i): s=None if w is None else ('f1' if i<8 else 'm1'); E,N,V=predict(a,o['S'],D[k],0,D[k]['n'],spk=s,seed=i); return through(p,q['S'],E,N,V,D[k]['g'])
        go(m+' '+(w or 'as itself'),f)
if os.environ.get('GUESS'):
    from align import tokens,lay; TX=json.load(open('/tmp/par/texts.json')); PH=dict(zip(TX,json.load(open('/tmp/par/phones2.json'))))
    a,o=load_(AV[-1])
    def f(k,i,spk=None,ph=None,eff=True):
        d=D[k]; L,n=lay(tokens(ph[J[k]['text']] if ph else J[k]['ph'])); u=np.linspace(0,d['n']-1,n); g=np.interp(u,np.arange(d['n']),d['g']).astype(np.float32); e=dict(d,tok=L,g=g,eff=np.interp(u,np.arange(d['n']),d['eff']).astype(np.float32) if eff else np.zeros(n,np.float32)); E,N,V=predict(a,o['S'],e,0,n,spk=spk,seed=i); return through(p,q['S'],E,N,V,g)
    go('old lengths',f); go('new lengths',lambda k,i:f(k,i,ph=PH)); go('new, effort 0',lambda k,i:f(k,i,ph=PH,eff=False)); go('new, f1/m1',lambda k,i:f(k,i,'f1' if i<8 else 'm1',PH))
