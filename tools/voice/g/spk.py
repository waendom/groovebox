"""free recordings of people who read (Kathleen, CC0; VCTK p311 and p345, CC BY 4.0) → fe/kat_*, fe/v0_*, fe/v1_* and the sounds of their sentences"""
import glob,json,os,subprocess,sys,time,numpy as np
from multiprocessing import Pool
def flac(f): r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar','48000','-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).astype(float)
def listing():
    J=[]; K='/home/claude/rhasspy/dataset-voice-kathleen/data/'; F=sorted(glob.glob(K+'*.wav')); r=np.random.default_rng(5); r.shuffle(F); seen=set()
    for f in F:
        t=open(f[:-4]+'.txt',encoding='utf8',errors='replace').read().strip(); b=os.path.basename(f)[:-4]; k=b.rsplit('_',1)[0]
        if k in seen or not 20<len(t)<120 or any(c.isdigit() for c in t): continue
        seen.add(k); J.append((f,'kat_'+b,t,120,400)); 
        if len(seen)>=1050: break
    V='/home/claude/milletyann/vctk-corpus-0.92/VCTK-Corpus-0.92/'
    for i,p in enumerate(('p311','p345')):
        for f in sorted(glob.glob(f'{V}wav48_silence_trimmed/{p}/*_mic1.flac')):
            b=os.path.basename(f).replace('_mic1.flac',''); q=f'{V}txt/{p}/{b}.txt'
            if os.path.exists(q): J.append((f,f'v{i}_{b}',open(q).read().strip(),60,300))
    return J
def run_(x):
    import feats
    from scipy.io import wavfile; w=f'/tmp/par/{x[1]}.wav'; y=flac(x[0]); wavfile.write(w,48000,(np.clip(y,-1,1)*32767).astype(np.int16)); o=feats.one((w,f'fe/{x[1]}.npz',x[3],x[4],None,0,None,1.)); np.save(f'wv/{x[1]}.npy',(np.clip(y,-1,1)*32767).astype(np.int16)); os.remove(w); return o
if __name__=='__main__':
    J=listing(); print(len(J)); T_=[x[2] for x in J]; json.dump(T_,open('/tmp/par/texts.json','w'))
    r=subprocess.run(['node','phones.mjs','/tmp/par/texts.json','/tmp/par/phones.json'],capture_output=True,text=True); print(r.stdout,r.stderr[:500]); P=json.load(open('/tmp/par/phones.json')); json.dump({x[1]:dict(text=x[2],ph=p,src=x[0]) for x,p in zip(J,P)},open('speech.json','w'))
    t=time.time(); _=0
    with Pool(int(sys.argv[1])) as p:
        for i,o in enumerate(p.imap_unordered(run_,J)):
            if i%60==0: print(i,o,round(time.time()-t),flush=True)
    print('done',round(time.time()-t))
