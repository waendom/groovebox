import numpy as np
TA=np.array([1.,3.,8.,20.])
def feats(pf,pe,d,dp,dn,s,sp,sn,c,cp,cn,w,wn,style):
    pf=pf[:,None].astype(np.float32); pe=pe[:,None].astype(np.float32); z=lambda x:np.asarray(x,np.float32)[:,None]
    return np.concatenate([np.exp(-pf/TA),np.exp(-pe/TA),z((pf[:,0]+.5)/np.maximum(d,1)),z(np.log1p(d)/4),z(np.log1p(np.minimum(dp,60))/4),z(np.log1p(np.minimum(dn,60))/4),z(s==1),z(s==2),z(sp==1),z(sn==1),z(c),z(cp),z(cn),z(w),z(wn),z(style)],1).astype(np.float32)
