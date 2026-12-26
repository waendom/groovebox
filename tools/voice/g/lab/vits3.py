import sys,os; sys.path[:0]=['/home/claude/g','/home/claude/singer-g/tools/voice','/home/claude/singer-g/tools/voice/g2p']
import json,subprocess,contextlib,io
with contextlib.redirect_stdout(io.StringIO()): from vits2 import *
from analyse import *; from fast import apfast,f0fast
def synth(sid,ts=T,**k):
    y=[]
    for t in ts:
        W=words(t); ph=[]
        for i,w in enumerate(W): ph+= ([' '] if i else [])+list(w)
        y.append(tts.say(ph,sid,**k)[0])
    return np.concatenate(y)
if __name__=='__main__':
    for sid in (103,27):
        y=synth(sid); e=spk(y,22050); r=sorted(((float(e@v)/np.linalg.norm(v),p) for p,v in E.items()),reverse=True)[:3]; h=human(y,22050); print('VITS',sid,'nearest real',[(p,round(s,2)) for s,p in r],'synsp %.3f margin %.2f'%(h['synsp'],h['margin']),'dnsmos',dns(y,22050).round(2))
        x=np.concatenate([flac(f) for f in sorted(glob.glob(R+r[0][1]+'/*.flac'))][-3:]); h=human(x,48000); print('   real',r[0][1],'synsp %.3f margin %.2f'%(h['synsp'],h['margin']),dns(x,48000).round(2))
