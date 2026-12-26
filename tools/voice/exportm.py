import os; ROOT=os.environ.get('GROOVEBOX',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))
import sys,pickle,numpy as np,base64,json
sid,src=sys.argv[1],sys.argv[2]; m=pickle.load(open(src,'rb')); P=m['P']; parts=[];raw=[]; name='female' if sid=='103' else 'male'
def add(k,x,per):
    x=np.atleast_2d(np.asarray(x,np.float32)); sc=(np.abs(x).max(0) if per else np.abs(x).max(keepdims=True).ravel())/127; sc=np.maximum(sc,1e-9); raw.append(np.clip(np.round(x/sc),-127,127).astype(np.int8).tobytes()); parts.append([k,x.shape[0],x.shape[1],[float(f'{v:.4g}') for v in sc]])
add('em',P['em'].reshape(-1,m['EM']),False)
for k in ('w1','b1','w2','b2','w3','b3'): add(k,P[k],k[0]=='w' or k=='b3')
add('base',m['base'],False); add('mean',m['mu'],True)
d=dict(labels=m['LB'],EM=m['EM'],H1=P['w1'].shape[1],H2=P['w2'].shape[1],C=m['C'],SC=m['SC'],parts=parts)
open(ROOT+f"/js/vox/voice-{'f' if sid=='103' else 'm'}.js",'w').write(f'''// The {name} speaker: what the network in mouth.js has learned, eight bits a weight. No recordings are in here.
// Trained with tools/voice on speech of a VITS model (MIT) for the VCTK corpus (CC BY 4.0); see README, "The voice".
export const voice = {json.dumps(d,separators=(',',':'))};
voice.data = '{base64.b64encode(b''.join(raw)).decode()}';
'''); print(sum(map(len,raw))//1024,'KB')
