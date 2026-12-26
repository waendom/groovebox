from t0 import *; import subprocess,glob,json
from judge import *
def flac(f): r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar','48000','-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).astype(float)
R='/home/claude/milletyann/vctk-corpus-0.92/VCTK-Corpus-0.92/wav48_silence_trimmed/'
real={}
for p in sorted(glob.glob(R+'*')):
    x=np.concatenate([flac(f) for f in sorted(glob.glob(p+'/*.flac'))[:4]]); real[p[-4:]]=x; h=human(x,48000); print(p[-4:],'real  synsp %.3f speech %.2f margin %.2f'%(h['synsp'],h['speech'],h['margin']),dns(x,48000).round(2))
k=sorted(glob.glob('/home/claude/rhasspy/dataset-voice-kathleen/data/*.wav'))
x=np.concatenate([rdw(f)[0] for f in k[100:104]]); h=human(x,48000); print('kathleen real synsp %.3f margin %.2f'%(h['synsp'],h['margin']))
