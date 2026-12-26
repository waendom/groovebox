"""Measure the waveform (not the control signal) on the same steady interval."""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly
from corpus import f0fast, SR
from listening import dominant
from scipy.signal import detrend, butter, sosfiltfilt

def modulation(y):
    # Fourier projection after removing linear trend. RMS excursion in the
    # 3-9 Hz range, and fraction of that excursion concentrated around 5.5 Hz.
    z=detrend(y,axis=0)
    w=np.hanning(len(z))[:,None]
    fft=np.fft.rfft(w*z,512,axis=0)*np.sqrt(2/512/np.sum(w*w))
    p=abs(fft)**2
    f=np.fft.rfftfreq(512,.01)
    band=(f>=3)&(f<=9)
    total=p[band].sum(0)
    # Check for a dominant oscillation at ANY frequency in this band, plus
    # zero-lag coupling between pitch and level (absolute normalized covariance).
    strong=np.convolve(p[band,0],np.ones(7),'valid').max()/(total[0]+1e-14)
    sync=abs(np.vdot(fft[band,0],fft[band,1]).real)/np.sqrt(total[0]*total[1]+1e-18)
    return np.sqrt(total), p[abs(f-5.5)<.65].sum(0)/(total+1e-14), strong, sync


def measure(x,hz):
    f,_=f0fast(resample_poly(x,1,2),24000,240,hz*.84,hz*1.17)
    frames=np.lib.stride_tricks.sliding_window_view(x,1920)[::480]
    f=f[2:2+len(frames)]
    keep=f>0
    if keep.mean()<.8: raise ValueError('pitch')
    f=np.interp(np.arange(len(f)),np.flatnonzero(keep),f[keep])
    sp=abs(np.fft.rfft(frames*np.hanning(1920),4096))**2
    freq=np.fft.rfftfreq(4096,1/SR)
    power=sp.sum(1)
    # Centre of gravity under 5 kHz and fraction above 2 kHz.
    mask=freq<5000
    cog=(sp[:,mask]*freq[mask]).sum(1)/sp[:,mask].sum(1)
    hi=sp[:,(freq>=2000)&(freq<4800)].sum(1)/power
    y=np.column_stack([1200*np.log2(f/hz),10*np.log10(power),1200*np.log2(cog/hz),10*np.log10(hi)])
    m, concentration, strong, sync=modulation(y)
    trend=sosfiltfilt(butter(3,2.4,fs=100,output='sos'),y[:,0])[6:-6]
    low=dominant(x)
    return np.r_[m,concentration[:3],np.median(y[:,3]),np.percentile(y[:,0],95)-np.percentile(y[:,0],5),np.median(cog),strong,sync,np.std(trend),np.mean(low),np.std(low)]


def report(corpus, folders):
    records=json.loads((corpus/'holds.json').read_text())
    for name in ['cast','others','vocobox']+folders:
        rows=[]
        for r in records:
            i=r['i']
            if name=='cast' and r['voice']<0: continue
            if name=='others' and (r['voice']>=0 or r['singer']=='martin'): continue
            if name=='vocobox' and r['singer']!='martin': continue
            real=name in ('cast','others','vocobox')
            path=corpus/f'{i}.real' if real else Path(name)/f'{i}.f32'
            if not path.exists(): continue
            n=min(160, int((r['end']-r['start'])*.72))
            if n<64: continue
            x=np.fromfile(path,'<f4').astype(float)
            start=(len(x)-n*480)//2 if real else 480*115
            try: row=measure(x[start:start+480*n],r['hz'])
            except ValueError: continue
            rows.append(np.r_[r['voice'],r['register'],i,row])
        if not rows: continue
        z=np.array(rows)
        np.savetxt(str(name)+'.csv',z,delimiter=',',header='voice,register,id,pitch,level,cog,high,fixpitch,fixlevel,fixcog,brightness,span,centroid,strongest,sync,slow,low,low_sd')
        print(name,len(rows),'median',np.round(np.median(z[:,3:],0),3))
        if name=='cast' or not real:
            for voice in range(6):
                q=z[z[:,0]==voice]
                if len(q):print(voice,len(q),np.round(np.median(q[:,3:],0),2))


if __name__=='__main__':report(Path(sys.argv[1]),sys.argv[2:])
