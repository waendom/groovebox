from nn import *; r=np.random.default_rng(0)
def chk(name,f,*xs):
    xs=[P(x) for x in xs]; w=None
    y=f(*xs); w=r.standard_normal(y.d.shape).astype(np.float32); (y*w).sum().backward(); 
    for x in xs:
        d=r.standard_normal(x.d.shape).astype(np.float32); e=2e-3; k=x.d.copy(); x.d=k+e*d; a=float((f(*xs).d*w).astype(np.float64).sum()); x.d=k-e*d; b=float((f(*xs).d*w).astype(np.float64).sum()); x.d=k; n=(a-b)/(2*e); g=float((x.g.astype(np.float64)*d).sum()); print(name,x.d.shape,'ok' if abs(n-g)<2e-2*max(1,abs(n)) else f'BAD {n} {g}')
s=lambda *k:r.standard_normal(k).astype(np.float32)
chk('lin',lin,s(3,7,5),s(5,4),s(4)); chk('conv',lambda a,b,c:conv(a,b,c,2),s(2,9,3),s(3,3,4),s(4)); chk('dw',lambda a,b:dw(a,b,2),s(2,11,3),s(5,3)); chk('norm',norm,s(2,4,6),s(6),s(6)); chk('conv2',lambda a,b,c:conv2(a,b,c,(2,1)),s(2,8,7,3),s(3,5,3,4),s(4)); chk('mix',lambda a,b:exp(tanh(a)*b)+sig(a[:, :1]),s(3,4),s(3,4)); chk('cat',lambda a,b:cat([a,b]),s(2,3),s(2,2)); chk('emb',lambda e:emb(e,np.array([[0,2],[1,2]])),s(3,4)); chk('huber',lambda a:huber(a),s(5,5))
