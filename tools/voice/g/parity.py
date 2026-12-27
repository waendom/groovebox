"""Does the compiled part say the same as the training code? parity.py SUNG.pkl TONE.pkl TUNE.pkl (after export.py): writes inputs, runs parity.mjs, compares."""
import sys,os,json,subprocess
from ac import *; from voc import *; import pn4 as pn
from evalac import tests
T0='/tmp/par'; os.makedirs(T0,exist_ok=True); here=os.path.dirname(os.path.abspath(__file__)); p,o=load_(sys.argv[1]); v,vo=load_(sys.argv[2]); u,_=load_(sys.argv[3]); S=o['S']; d,a,b=tests()[1]
toks=[(t,int(x),int(y)) for t,x,y in d['tok'] if y>a and x<a+800]; s0,s1=toks[0][1],toks[-1][2]; n=s1-s0; sub=dict(d,tok=[(t,x-s0,y-s0) for t,x,y in toks]); c,x=frames(sub['tok'],d['g'][s0:s1],d['eff'][s0:s1],0,n); y=fwd(p,c[None],x[None],np.array([SID['f1']]),np.zeros((1,n,NZ),np.float32)).d[0]
q=basis(x).astype(np.float32); q.tofile(T0+'/q.f32'); E,N,V,g=[d[k][s0:s1][None] for k in 'ENVg']; g=g.astype(np.float64); r=np.random.default_rng(0); z=np.zeros((1,n,VZ),np.float32); 
np.concatenate([E[0],N[0],V[0][:,None],g[0][:,None].astype(np.float32)],1).astype(np.float32).tofile(T0+'/f.f32'); vi=vin(E,N,V,g,S); np.concatenate([vi[0],z[0]],1).astype(np.float32).tofile(T0+'/x.f32'); vv=vfwd(v,vi,z).d[0]
q2=pn.prep(d); L=400; k0=s0; xs=np.concatenate([q2['x'][k0:k0+L,None],q2['y'][k0:k0+L,None],u['e'].d[q2['c'][k0+1:k0+L+1]],u['e2'].d[q2['nx'][k0+1:k0+L+1]],np.repeat(u['sp'].d[SID['f1']][None],L,0),q2['X'][k0+1:k0+L+1]],1).astype(np.float32); xs.tofile(T0+'/t.f32'); po=pn.pfwd(u,q2['x'][None,k0:k0+L],q2['y'][None,k0:k0+L],q2['c'][None,k0+1:k0+L+1],q2['nx'][None,k0+1:k0+L+1],np.array([SID['f1']]),q2['X'][None,k0+1:k0+L+1]).d[0]
pc=phase(g[0],(n-1)*HOP)[None]; A,H_,_=voice(v,E,N,V,g,pc,np.random.default_rng(1),S,z,parts=True); json.dump(dict(tok=[dict(t=t,n=int(y_-x_)) for t,x_,y_ in sub['tok']],n=n,L=L,nx=xs.shape[1]),open(T0+'/a.json','w'))
print(subprocess.run(['node',here+'/parity.mjs'],capture_output=True,text=True)); R=lambda f:np.fromfile(T0+'/'+f,np.float32)
def say(k,a,b): print(f'{k:12s} largest value {np.abs(a).max():.3f}, largest difference {np.abs(a-b).max():.5f}, rms difference {np.sqrt(((a-b)**2).mean()):.6f}')
say('mouth',y,R('mo.f32').reshape(n,-1)); no=R('no.f32').reshape(n,-1); say('tone net',vv[:n-4],no[2:n-2]); say('pitch net',po,R('to.f32').reshape(L,4)); t=R('tone.f32'); m=min(len(t),A.d.shape[1]); say('tone',A.d[0,2000:m-3000],t[2000:m-3000])
F=lambda x:10*np.log10(np.mean(np.abs(sf.rfft(np.lib.stride_tricks.sliding_window_view(x,1024)[::512]*np.hanning(1024)))**2,0)[2:380].reshape(-1,27).mean(1)); e=F(H_.d[0,3000:m-3000]); f=F(R('hiss.f32')[3000:m-3000]); print('hiss, dB in 14 bands, python and here',e.round(1),(f-e).round(1))
