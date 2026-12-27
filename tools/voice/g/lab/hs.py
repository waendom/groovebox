from evalvoc import *; from evalac import predict
m,o=load_('acg1.pkl'); p,q=load_('voc3.pkl'); R={}; MG=lambda f:1127*np.log(1+f/700)
def shape(a,b,c): return np.interp(MG(GR),MG(np.array([0,700,1000,2500,5000,18000])),np.array([a,a,a,b,c,c]))/8.686
for i,(d,a,b) in enumerate(tests()):
    g=d['g'][a:b]; E,N,V=predict(m,o['S'],d,a,b,seed=i); 
    for nm,h in (('0',(0,0,0)),('-6 -4 -2',(-6,-4,-2)),('-10 -7 -4',(-10,-7,-4)),('-12 -10 -8',(-12,-10,-8)),('-20',(-20,-20,-20))):
        s=shape(*h); put(R,'measured '+nm,i,through(p,q['S'],d['E'][a:b],d['N'][a:b]+d['V'][a:b,None]*s,d['V'][a:b],g)); put(R,'mouth '+nm,i,through(p,q['S'],E,N+V[:,None]*s,V,g))
table(R)
