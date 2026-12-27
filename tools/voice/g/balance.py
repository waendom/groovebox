"""balance.py F_DIR G_DIR: colour of the held vowels against the six singers' own (dB in bands, level taken out), likeness of the voice (speaker embedding), and the loudness of the sung lines of both"""
import sys,os,glob,numpy as np; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.dirname(HERE)); from loud import lufs; from judge import spk
AT=[150,400,1000,2000,3500,5500,8000,12000]; S=['f1','f8','m1','m5','m6','m11']; NM=['SOUL F','EDGE F','SOUL M','VELVET M','CLEAR M','SMOKE M']
rd=lambda f:np.fromfile(f,np.float32).astype(float)
def held(s,v): # the notes a singer really holds: [(note, sound)]
    f=np.load(glob.glob(f'/home/claude/g/fe/voc_{s}_long_straight_{v}.npz')[0])['f']; x=np.load(glob.glob(f'/home/claude/g/wv/voc_{s}_long_straight_{v}.npy')[0]).astype(float)/32768; st=np.where(f>0,69+12*np.log2(np.maximum(f,1)/440),-1); o=[]
    for n in ((60,72,77) if s[0]=='f' else (48,60,65)):
        ok=np.abs(st-n)<.8; i=0; best=(0,0)
        while i<len(ok):
            j=i
            while j<len(ok) and ok[j]: j+=1
            if j-i>best[0]: best=(j-i,i)
            i=max(j,i+1)
        if best[0]>=170: o.append((n,x[(best[1]+15)*240:(best[1]+best[0]-15)*240]))
    return o
def mid(x,s=1.2): e=np.convolve(x*x,np.ones(4800)/4800,'same'); on=np.flatnonzero(e>e.max()*.2); c=(on[0]+on[-1])//2; n=int(s*24000); return x[max(0,c-n):c+n]
def ltas(x): 
    n=4096; F=np.lib.stride_tricks.sliding_window_view(x,n)[::1024]; P=(np.abs(np.fft.rfft(F*np.hanning(n)))**2).mean(0); f=np.fft.rfftfreq(n,1/48000); return np.array([10*np.log10(P[(f>a/2**.5)&(f<a*2**.5)].mean()+1e-12) for a in AT])
if __name__=='__main__':
    W='/home/claude/g/wv/'
    for i,s in enumerate(S):
        P=[(v,n,mid(h)) for v in 'aeiou' for n,h in held(s,v)]; eh=np.mean([spk(h,48000) for _,_,h in P],0); r=[]
        for d in sys.argv[1:]:
            X=[mid(rd(f'{d}/{i}_vowel_{v}_{n}.f32')) for v,n,_ in P]; D=np.median([(ltas(x)-ltas(h)) for x,(_,_,h) in zip(X,P)],0); D-=D[1:4].mean(); e=np.mean([spk(x,48000) for x in X],0); lk=float(e@eh/np.linalg.norm(e)/np.linalg.norm(eh)); lv=np.mean([lufs(rd(f)) for f in sorted(glob.glob(f'{d}/{i}_line_*.f32'))]) if glob.glob(f'{d}/{i}_line_*') else np.nan; r.append((D.round(0).astype(int).tolist(),round(lk,2),round(lv,1)))
        print(NM[i],'  '.join(f'{os.path.basename(d)}: {q}' for d,q in zip(sys.argv[1:],r)),flush=True)
