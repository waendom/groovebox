"""the decisive test, to listen to: recording, rebuilt by F, rebuilt by G, said by F, said by G (same sounds, same times, same pitch)"""
import sys,json; from evalvoc import *; from evalac import predict; from feedt import run,bands22,share,units; from syn import Take; from align import align,tokens; import subprocess,spk,feats,glob,os
from scipy.io import wavfile
def flt(x): return x/np.sqrt((x**2).mean())*.06
os.makedirs('v6',exist_ok=True); q,qo=load_('voc3.pkl')
def save(n,x): np.save(f'v6/{n}.npy',np.nan_to_num(x).astype(np.float32))
def rebuild(name,x,m,lo,hi,voice):
    x=x[:len(x)//240*240]; t=Take(x+1e-7*np.random.default_rng(0).standard_normal(len(x)),lo,hi); fr=t.a.f; f0=t.g.tolist(); S=bands22(x,fr); base=dict(len=len(x),n=len(x),f0=f0,voice=voice)
    save(name+'_1human',x); save(name+'_2F',run(dict(base,mode='ideal',S=S.ravel().tolist(),A=share(t).ravel().tolist(),V=t.V.tolist())|dict(n=len(S)))[:len(x)])
    wavfile.write('/tmp/par/v6.wav',48000,(np.clip(x,-1,1)*32767).astype(np.int16)); o='/tmp/par/v6.npz'; os.path.exists(o) and os.remove(o); feats.one(('/tmp/par/v6.wav',o,lo,hi,None,0,None,1.)); z=np.load(o); d={k:z[k].astype(np.float32) for k in 'ENVg'}; save(name+'_3G',through(q,qo['S'],d['E'],d['N'],d['V'],d['g'])); return d,base,x
if __name__=='__main__':
    sys.path.insert(0,'/home/claude/singer-g/tools/voice/g'); from balance import held; h=[x for n,x in held('f8','a') if n==72][0][:int(3*48000)]; rebuild('vowel',h,'f8',120,1100,1)
    # a sentence nobody trained on, CC0
    J=json.load(open('speech.json')); F=sorted(glob.glob('/home/claude/rhasspy/dataset-voice-kathleen/data/*.wav')); used={os.path.basename(k).split('kat_')[-1].rsplit('_',1)[0] for k in J}; C=[f for f in F if os.path.basename(f)[:-4].rsplit('_',1)[0] not in used]; C=[f for f in C if 28<len(open(f[:-4]+'.txt').read())<60 and not any(c.isdigit() for c in open(f[:-4]+'.txt').read())]; print(len(C)); f=C[int(sys.argv[1]) if len(sys.argv)>1 else 0]; text=open(f[:-4]+'.txt').read().strip(); print(text); x=spk.flac(f); d,base,x=rebuild('sentence',x,'kat',120,400,0)
    json.dump([text],open('/tmp/par/t1.json','w')); subprocess.run(['node','phones.mjs','/tmp/par/t1.json','/tmp/par/p1.json'],capture_output=True); ph=json.load(open('/tmp/par/p1.json'))[0]; m,o=load_(sys.argv[2] if len(sys.argv)>2 else 'acr1.pkl'); T_,c=align(m,o['S'],d,ph,['kat']); print('laid over each other, cost',round(c,2),T_[:12])
    n=len(d['g']); u=[]; 
    for t,a,b in T_:
        if t[-1]=='c' and t[:-1] in STOP: u.append(dict(id=t[:-1],ms=5*(b-a),shut=5*(b-a),stress=0,coda=False,word=False)); continue
        if u and u[-1]['id']==t and u[-1]['shut'] and u[-1]['ms']==u[-1]['shut']: u[-1]['ms']+=5*(b-a); continue
        u.append(dict(id=t,ms=5*(b-a),shut=0,stress=1 if t in VOW else 0,coda=False,word=False))
    save('sentence_4F',run(dict(base,mode='mouth',units=u,n=len(x),tidy=True))[:len(x)])
    from data import level,smooth
    lv=level(d['E'],d['N'],d['V']); idx=np.flatnonzero(d['V']>.5); eff=smooth(np.interp(np.arange(n),idx,lv[idx]),121)-np.median(lv[idx]); e=dict(tok=T_,g=d['g'],eff=eff.astype(np.float32),spk='f1'); E,N,V=predict(m,o['S'],e,0,n,spk='f1',seed=3); save('sentence_4G',through(q,qo['S'],E,N,V,d['g']))
