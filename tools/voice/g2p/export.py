import os; ROOT=os.environ.get('GROOVEBOX',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import pickle,numpy as np,base64,json
P,labs,test=pickle.load(open('model.pkl','rb')); parts=[];raw=[]
def add(k,m,per):
    m=np.atleast_2d(m); sc=(np.abs(m).max(0) if per else np.abs(m).max(keepdims=True).ravel())/127; sc=np.maximum(sc,1e-9); raw.append(np.clip(np.round(m/sc),-127,127).astype(np.int8).tobytes()); parts.append([k,m.shape[0],m.shape[1],[float(f'{x:.3g}') for x in sc]])
for k in ['ec','eq','w1','b1','w2','b2','w3','b3']: add(k,P[k],k in('w1','w2','w3'))
s=dict(labels=labs,size=dict(W=7,EC=P['ec'].shape[1],EQ=P['eq'].shape[1],H1=P['w1'].shape[1],H2=P['w2'].shape[1],PREV=4),parts=parts)
open(ROOT+'/js/vox/g2p-data.js','w').write('// How letters sound: a small network learned from CMUdict (see english-words.js for its licence), trained with tools/voice.\n// Letters around the place and the sounds said so far go in, the next sounds come out. Eight bits a weight.\nexport const G2P = '+json.dumps(s,separators=(',',':'))+";\nG2P.data = '"+base64.b64encode(b''.join(raw)).decode()+"';\n")
json.dump([[t,p] for t,p,g in test[:600]],open('g2p/test.json','w')); print(sum(map(len,raw))//1024,'KB')
