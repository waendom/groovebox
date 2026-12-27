"""reconstruction of the ten held-out places from the 80-place measurements: which sound maker keeps the human"""
from voc import *; from evalac import tests,render,table; from gtest import put; from ladder import clips,clip; import onnxruntime as ort
from scipy.signal import resample_poly
def through(p,S,E,N,V,g,seed=1,z=1.):
    g=g.astype(np.float64); n=len(g); pc=phase(g,(n-1)*HOP)[None]; r=np.random.default_rng(seed); return voice(p,E[None],N[None],V[None],g[None],pc,r,S,znoise(r,1,n)[...,:VZ]*z).d[0].astype(float)
if __name__=='__main__':
    R={}; C_=clips()[0]; vs={a:load_(a) for a in sys.argv[1:]}
    for i,((s,f,a,b),(d,fa,fb)) in enumerate(zip(C_,tests())):
        x=clip(f,a,b); E,N,V,g=[d[k][fa:fb] for k in 'ENVg']; put(R,'human',i,x)
        for k,(p,o) in vs.items(): put(R,k,i,through(p,o['S'],E,N,V,g))
        put(R,'plain',i,through(None,None,E,N,V,g))
    table(R)
