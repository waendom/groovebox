"""Fit simultaneous pitch and level motion from sustained notes outside SINGER.
NSP hVd distributions are used only to estimate similarity of adjacent vowels.
"""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly
from corpus import f0fast
from scipy.signal import butter, sosfiltfilt


def features(x, hz):
    f,_ = f0fast(resample_poly(x,1,2), 24000,240, hz*.84,hz*1.17)
    frames = np.lib.stride_tricks.sliding_window_view(x,1920)[::480]
    level = 10*np.log10(1e-12+np.mean(frames**2*np.hanning(1920),axis=1))
    f=f[2:2+len(frames)]
    good=f>0
    f=np.interp(np.arange(len(f)),np.flatnonzero(good),f[good])
    y=np.column_stack([1200*np.log2(f/hz),level])
    y=sosfiltfilt(butter(2,[2,14],fs=100,btype='bandpass',output='sos'),y,axis=0)
    trim=max(10,len(y)//8)
    return y[trim:-trim]


def fit(pool):
    windows=[]
    for r in json.loads((pool/'holds.json').read_text()):
        if r['voice']>=0 or r['singer']=='martin': continue
        x=np.fromfile(pool/f"{r['i']}.real",'<f4').astype(float)
        y=features(x,r['hz'])
        y=np.clip(y/np.maximum(np.std(y,axis=0),[2,.08]),-3,3)
        # 12 steps of causal history, both channels. Equal weight per take.
        z=np.lib.stride_tricks.sliding_window_view(y,(13,2))[:,0].reshape(-1,26)
        windows.append(z/np.sqrt(len(z)))
    data=np.vstack(windows)
    x,y=data[:,:-2],data[:,-2:]
    w=np.linalg.solve(x.T@x + np.eye(24)*.003*len(windows),x.T@y)
    err=y-x@w
    excite=np.linalg.cholesky(err.T@err/len(windows))
    radius=max(abs(np.linalg.eigvals(np.vstack([np.eye(24)[2:],w.T]))))
    print(len(windows),'training notes, spectral radius',radius)
    assert radius < .997
    return w,excite


def similarity(path):
    import rdata
    table=rdata.read_rda(path)['nsp_vows']
    assert len(table)==2659
    med=table.groupby(['Sex','Vowel'],observed=True)[['F1','F2']].median()
    pairs={'AE':('ae','aa'),'AH':('uh','aa'),'EY':('ey','eh'),
           'IH':('ih','iy'),'AO':('ao','ow'),'UH':('oo','uw')}
    # Attenuate the borrowed template as mouth shapes diverge. No speech
    # pitch is imported into singing. Other pairs keep their default.
    result=[]
    for sex in ['f','m']:
        weights={}
        for key,(a,b) in pairs.items():
            ratio=med.loc[sex,a].values.astype(float)/med.loc[sex,b].values.astype(float)
            weights[key]=round(float(np.clip(.56*np.exp(-1.85*np.sum(np.log2(ratio)**2)),.15,.42)),3)
        result.append(weights)
    return result


if __name__=='__main__':
    pool, nsp, out=map(Path,sys.argv[1:])
    w,excite=fit(pool)
    with out.open('w') as f:
        f.write('// VocalSet (Wilkins et al., 2018), CC BY 4.0. NSP (Clopper et al., 2005).\n')
        f.write('// Derived with tools/voice/holds/fit.py. See SINGER.md for attribution.\n')
        for k,a in [('LAGS',w.T.round(8).tolist()),('DRIVE',excite.round(8).tolist()),('AFFINITY',similarity(nsp))]:
            f.write('export const '+k+' = '+json.dumps(a)+';\n')
