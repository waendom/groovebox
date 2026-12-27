"""rate.py DIR…: the files of listen.mjs through the judges: tag margin, DNSMOS, and what Whisper hears of the words"""
import sys,os,glob; sys.path.insert(0,'/home/claude/singer-g/tools/voice'); from judge import *; os.chdir('/home/claude/work/vox'); from asr import transcribe,wer,cer
T=dict(sentence='Take me somewhere I have never been.',clusters='Cold streets twist through the frost, and strangers drift past.',diphthongs='My mind is open wide, no doubt, no noise outside.',nasals='Moonlight is humming along in an empty morning.',fast='Quick as a spark I am running and jumping and catching the beat.'); SAID=['The world keeps moving, even when I stand still.',T['fast']]
def rd(f): return np.fromfile(f,np.float32).astype(float)
def fold(d,words=True):
    out={}; 
    for f in sorted(glob.glob(d+'/*.f32')):
        n=os.path.basename(f)[:-4]; k=n.split('_'); x=rd(f); g={'line':'sung lines','said':'spoken','vowel':'vowels','held':'held'}[k[1]]; h=human(x,48000); r=dict(margin=h['margin'],syn=max(h['synsing'],h['synsp']),mos=dns(x,48000)[2],voice=int(k[0]),what=k[2])
        if words and k[1] in('line','said'): t=T[k[2]] if k[1]=='line' else SAID[int(k[2])]; y,lp=transcribe(x,48000); r.update(cer=min(1,cer(t,y)),wer=min(1,wer(t,y)),fit=lp,heard=y)
        out.setdefault(g,[]).append(r)
    return out
if __name__=='__main__':
    for d in sys.argv[1:]:
        for g,R in fold(d).items():
            m=lambda k:np.mean([r[k] for r in R]); print(f"{d:10s} {g:10s} margin {m('margin'):5.2f} synthetic {m('syn'):.3f} mos {m('mos'):.2f}",('letters wrong %.1f %% words %.1f %% fit %.2f'%(100*m('cer'),100*m('wer'),m('fit')) if 'cer' in R[0] else ''),' by voice',[round(np.mean([r['margin'] for r in R if r['voice']==v]),2) for v in range(6)],flush=True)
            if 'cer' in R[0]: print('     by line',{w:(round(np.mean([r['margin'] for r in R if r['what']==w]),2),round(100*np.mean([r['cer'] for r in R if r['what']==w]))) for w in dict.fromkeys(r['what'] for r in R)})
